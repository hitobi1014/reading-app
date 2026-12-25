import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import type { Task } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processNextDate, processToday } from './task-date.js';

const MAX_TITLE_LENGTH = 200;
const REPEAT_RULE = /^(DAILY|WEEKLY:[1-7](,[1-7])*|MONTHLY:([1-9]|[12]\d|3[01]))$/;
const SEOUL_OFFSET = 9 * 60 * 60 * 1000;

const processTask = ({ id, title, date, repeatRule, doneAt }: Task) => ({
  id,
  title,
  date: date && date.toISOString().slice(0, 10),
  repeatRule,
  doneAt,
});

const processDate = (value: unknown) => {
  if (value === null) return null;
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value) : null;
  // 2월 30일은 3월 2일로 바뀌므로 다시 글자로 바꿔 비교한다
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('날짜가 올바르지 않습니다');
  }
  return date;
};

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processTaskInput = (body: unknown, current: Pick<Task, 'title' | 'date' | 'repeatRule'>) => {
  const input = (body ?? {}) as { title?: unknown; date?: unknown; repeatRule?: unknown };

  const title = input.title === undefined ? current.title : input.title;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`제목은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }

  const date = input.date === undefined ? current.date : processDate(input.date);

  const repeatRule = input.repeatRule === undefined ? current.repeatRule : input.repeatRule;
  if (repeatRule !== null && (typeof repeatRule !== 'string' || !REPEAT_RULE.test(repeatRule))) {
    throw new BadRequestException('반복 규칙이 올바르지 않습니다');
  }
  if (repeatRule && !date) throw new BadRequestException('반복하려면 날짜가 필요합니다');

  return { title: title.trim(), date, repeatRule };
};

@Controller('tasks')
@UseGuards(LoginGuard)
export class TasksController {
  constructor(private readonly prisma: PrismaService) {}

  // 끝내지 않은 할 일 전부와 오늘 끝낸 할 일
  @Get()
  async getTasks(@Req() req: LoginRequest) {
    const startOfToday = new Date(processToday().getTime() - SEOUL_OFFSET);
    const tasks = await this.prisma.task.findMany({
      where: { userId: req.user.id, OR: [{ doneAt: null }, { doneAt: { gte: startOfToday } }] },
      orderBy: { createdAt: 'asc' },
    });
    return tasks.map(processTask);
  }

  @Post()
  async createTask(@Req() req: LoginRequest, @Body() body: unknown) {
    const input = processTaskInput(body, { title: '', date: null, repeatRule: null });
    return processTask(await this.prisma.task.create({ data: { ...input, userId: req.user.id } }));
  }

  @Patch(':id')
  async updateTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const task = await this.prisma.task.findUnique({ where });
    if (!task) throw new NotFoundException('할 일이 없습니다');
    const input = processTaskInput(body, task);
    return processTask(await this.prisma.task.update({ where, data: { ...input, isEdited: true } }));
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.task.deleteMany({ where: { id, userId } });
      if (count === 0) throw new NotFoundException('할 일이 없습니다');
      await tx.activityEvent.deleteMany({ where: { userId, type: 'TASK', refId: id } });
    });
  }

  @Put(':id/done')
  @HttpCode(204)
  async completeTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      // 두 번 눌러도 기록과 다음 할 일이 하나만 생기도록, 끝내지 않은 것만 바꾸고 바뀐 수를 본다
      const { count } = await tx.task.updateMany({ where: { id, userId, doneAt: null }, data: { doneAt: new Date() } });
      const task = await tx.task.findUnique({ where: { id, userId }, include: { next: true } });
      if (!task) throw new NotFoundException('할 일이 없습니다');
      if (count === 0) return;

      const today = processToday();
      await tx.activityEvent.create({ data: { userId, type: 'TASK', date: today, refId: id } });
      if (task.repeatRule && task.date && !task.next) {
        await tx.task.create({
          data: {
            userId,
            title: task.title,
            // 밀린 할 일을 끝냈을 때 다음 할 일까지 이미 지난 날짜가 되지 않게 한다
            date: processNextDate(task.repeatRule, task.date > today ? task.date : today),
            repeatRule: task.repeatRule,
            previousId: id,
          },
        });
      }
    });
  }

  @Delete(':id/done')
  @HttpCode(204)
  async reopenTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({ where: { id, userId }, data: { doneAt: null } });
      if (count === 0) throw new NotFoundException('할 일이 없습니다');
      await tx.activityEvent.deleteMany({ where: { userId, type: 'TASK', refId: id } });
      await tx.task.deleteMany({ where: { userId, previousId: id, doneAt: null, isEdited: false } });
    });
  }
}
