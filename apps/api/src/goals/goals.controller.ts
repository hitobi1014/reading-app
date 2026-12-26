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
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { type Goal, GoalStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { processTask, TASK_INCLUDE, TASK_ORDER } from '../tasks/tasks.controller.js';
import { processProgress } from './goal-progress.js';

const MAX_TITLE_LENGTH = 100;
const MAX_MEMO_LENGTH = 5000;

const processIsStatus = (value: unknown): value is GoalStatus => Object.values(GoalStatus).some((status) => status === value);

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processGoalInput = (body: unknown, current?: Goal) => {
  const input = (body ?? {}) as {
    title?: unknown;
    memo?: unknown;
    status?: unknown;
    startOn?: unknown;
    dueOn?: unknown;
  };

  const title = input.title === undefined ? current?.title : input.title;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`이름은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }

  const memo = input.memo === undefined ? (current?.memo ?? null) : input.memo;
  if (memo !== null && (typeof memo !== 'string' || memo.length > MAX_MEMO_LENGTH)) {
    throw new BadRequestException(`메모는 ${MAX_MEMO_LENGTH}자까지 쓸 수 있습니다`);
  }

  const status = input.status === undefined ? (current?.status ?? 'ACTIVE') : input.status;
  if (!processIsStatus(status)) throw new BadRequestException('상태가 올바르지 않습니다');

  const startOn = input.startOn === undefined && current ? current.startOn : processDate(input.startOn);
  const dueOn = input.dueOn === undefined && current ? current.dueOn : processDate(input.dueOn);
  if (dueOn <= startOn) throw new BadRequestException('목표일은 시작일보다 뒤여야 합니다');

  return { title: title.trim(), memo: memo?.trim() || null, status, startOn, dueOn };
};

@Controller('goals')
@UseGuards(LoginGuard)
export class GoalsController {
  constructor(private readonly prisma: PrismaService) {}

  private async processGoals(goals: Goal[], userId: string) {
    const where = { userId, goalId: { in: goals.map(({ id }) => id) } };
    const [tasks, activities] = await Promise.all([
      // 반복 할 일은 끝낼 때마다 다음 것이 생겨 100%가 될 수 없으므로 진행률에서 뺀다
      this.prisma.task.groupBy({ by: ['goalId'], where: { ...where, repeatRule: null }, _count: { _all: true, doneAt: true } }),
      this.prisma.activityEvent.groupBy({ by: ['goalId'], where, _max: { date: true } }),
    ]);
    const today = processToday();
    return goals.map((goal) => {
      const count = tasks.find(({ goalId }) => goalId === goal.id)?._count;
      const lastActivityOn = activities.find(({ goalId }) => goalId === goal.id)?._max.date ?? null;
      return {
        id: goal.id,
        title: goal.title,
        memo: goal.memo,
        status: goal.status,
        startOn: goal.startOn.toISOString().slice(0, 10),
        dueOn: goal.dueOn.toISOString().slice(0, 10),
        taskCount: count?._all ?? 0,
        doneCount: count?.doneAt ?? 0,
        ...processProgress(goal, count ? count.doneAt / count._all : null, lastActivityOn, today),
      };
    });
  }

  @Get()
  async getGoals(@Req() req: LoginRequest) {
    const userId = req.user.id;
    const goals = await this.prisma.goal.findMany({ where: { userId }, orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }] });
    return this.processGoals(goals, userId);
  }

  @Get(':id')
  async getGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    const goal = await this.prisma.goal.findUnique({ where: { id, userId } });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    const [[result], tasks] = await Promise.all([
      this.processGoals([goal], userId),
      this.prisma.task.findMany({ where: { userId, goalId: id }, include: TASK_INCLUDE, orderBy: TASK_ORDER }),
    ]);
    return { ...result, tasks: tasks.map(processTask) };
  }

  @Post()
  async createGoal(@Req() req: LoginRequest, @Body() body: unknown) {
    const { id } = await this.prisma.goal.create({ data: { ...processGoalInput(body), userId: req.user.id } });
    return { id };
  }

  @Patch(':id')
  @HttpCode(204)
  async updateGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const goal = await this.prisma.goal.findUnique({ where });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    await this.prisma.goal.update({ where, data: processGoalInput(body, goal) });
  }

  // 할 일은 연결만 풀리고, 이미 한 일의 기록은 남는다
  @Delete(':id')
  @HttpCode(204)
  async deleteGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.goal.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('프로젝트가 없습니다');
  }
}
