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
import { processTitle } from '../goals/goals.controller.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processDate, processToday, processWeekStart } from '../tasks/task-date.js';

const processWeeklyCount = (value: unknown) => {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 7) {
    throw new BadRequestException('주간 목표는 1회부터 7회까지 정할 수 있습니다');
  }
  return value;
};

@Controller('habits')
@UseGuards(LoginGuard)
export class HabitsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHabits(@Req() req: LoginRequest) {
    const today = processToday();
    // 월요일에는 어제가 지난주라서 하루 더 앞에서부터 가져온다
    const from = new Date(Math.min(processWeekStart(today).getTime(), today.getTime() - DAY));
    const habits = await this.prisma.habit.findMany({
      where: { userId: req.user.id },
      include: {
        targets: { orderBy: { weekStartOn: 'desc' }, take: 1 },
        logs: { where: { date: { gte: from } }, orderBy: { date: 'asc' } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return habits.map(({ id, title, targets, logs }) => ({
      id,
      title,
      weeklyCount: targets[0]?.weeklyCount ?? null,
      dates: logs.map(({ date }) => date.toISOString().slice(0, 10)),
    }));
  }

  @Post()
  async createHabit(@Req() req: LoginRequest, @Body() body: unknown) {
    const input = (body ?? {}) as { title?: unknown; weeklyCount?: unknown };
    const weeklyCount = processWeeklyCount(input.weeklyCount ?? null);
    const { id } = await this.prisma.habit.create({
      data: {
        userId: req.user.id,
        title: processTitle(input.title),
        targets: { create: { weekStartOn: processWeekStart(processToday()), weeklyCount } },
      },
    });
    return { id };
  }

  // 바꾼 주간 목표는 이번 주부터 적용한다
  @Patch(':id')
  @HttpCode(204)
  async updateHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const input = (body ?? {}) as { title?: unknown; weeklyCount?: unknown };
    const where = { id, userId: req.user.id };
    const title = input.title === undefined ? undefined : processTitle(input.title);
    const weeklyCount = input.weeklyCount === undefined ? undefined : processWeeklyCount(input.weeklyCount);
    if (!(await this.prisma.habit.findUnique({ where }))) throw new NotFoundException('습관이 없습니다');
    const weekStartOn = processWeekStart(processToday());
    await this.prisma.habit.update({
      where,
      data: {
        title,
        targets: weeklyCount === undefined ? undefined : {
          upsert: {
            where: { habitId_weekStartOn: { habitId: id, weekStartOn } },
            create: { weekStartOn, weeklyCount },
            update: { weeklyCount },
          },
        },
      },
    });
  }

  // 이미 한 일은 활동 기록에 남는다
  @Delete(':id')
  @HttpCode(204)
  async deleteHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.habit.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('습관이 없습니다');
  }

  @Put(':id/logs/:date')
  @HttpCode(204)
  async saveLog(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Param('date') dateText: string) {
    const userId = req.user.id;
    const date = processDate(dateText);
    const today = processToday();
    if (date > today || today.getTime() - date.getTime() > DAY) {
      throw new BadRequestException('오늘과 어제만 기록할 수 있습니다');
    }
    if (!(await this.prisma.habit.findUnique({ where: { id, userId } }))) throw new NotFoundException('습관이 없습니다');
    await this.prisma.$transaction(async (tx) => {
      const log = await tx.habitLog.upsert({
        where: { habitId_date: { habitId: id, date } },
        create: { habitId: id, date },
        update: {},
      });
      await tx.activityEvent.upsert({
        where: { type_refId: { type: 'HABIT_LOG', refId: log.id } },
        create: { userId, type: 'HABIT_LOG', date, refId: log.id },
        update: {},
      });
    });
  }

  @Delete(':id/logs/:date')
  @HttpCode(204)
  async deleteLog(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Param('date') dateText: string) {
    const userId = req.user.id;
    const log = await this.prisma.habitLog.findFirst({ where: { habitId: id, date: processDate(dateText), habit: { userId } } });
    if (!log) throw new NotFoundException('기록이 없습니다');
    await this.prisma.$transaction([
      this.prisma.habitLog.deleteMany({ where: { id: log.id } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'HABIT_LOG', refId: log.id } }),
    ]);
  }
}
