import { BadRequestException, Body, Controller, Get, HttpCode, Param, Put, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { HABIT_INCLUDE, processHabitWeek } from '../habits/habits.controller.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processDate, processWeekStart } from '../tasks/task-date.js';
import { processTask, TASK_INCLUDE, TASK_ORDER, UUID } from '../tasks/tasks.controller.js';

const MAX_FOCUS_COUNT = 3;

const processMonday = (value: string) => {
  const date = processDate(value);
  if (processWeekStart(date).getTime() !== date.getTime()) throw new BadRequestException('한 주는 월요일에 시작합니다');
  return date;
};

@Controller('plans')
@UseGuards(LoginGuard)
export class PlansController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('week/:startOn')
  async getWeek(@Req() req: LoginRequest, @Param('startOn') startOnText: string) {
    const userId = req.user.id;
    const startOn = processMonday(startOnText);
    const [plan, tasks, goals, habits] = await Promise.all([
      this.prisma.plan.findUnique({ where: { userId_period_startOn: { userId, period: 'WEEK', startOn } } }),
      this.prisma.task.findMany({
        where: { userId, date: { gte: startOn, lt: new Date(startOn.getTime() + 7 * DAY) } },
        include: TASK_INCLUDE,
        orderBy: TASK_ORDER,
      }),
      this.prisma.goal.findMany({ where: { userId } }),
      this.prisma.habit.findMany({ where: { userId }, include: HABIT_INCLUDE, orderBy: { createdAt: 'asc' } }),
    ]);

    // 프로젝트는 그 주의 할 일과 연결한 습관으로, 습관은 그 주에 한 날로 얼마나 했는지 본다
    const focuses = (plan?.focusIds ?? []).flatMap((id) => {
      const habit = habits.find((item) => item.id === id);
      if (habit) return { id, type: 'HABIT', title: habit.title, taskCount: 0, doneCount: 0, habits: [processHabitWeek(habit, startOn)] };
      const goal = goals.find((item) => item.id === id);
      if (!goal) return [];
      const goalTasks = tasks.filter(({ goalId }) => goalId === id);
      return {
        id,
        type: 'GOAL',
        title: goal.title,
        taskCount: goalTasks.length,
        doneCount: goalTasks.filter(({ doneAt }) => doneAt).length,
        habits: habits
          .filter(({ goalId }) => goalId === id)
          .map((item) => processHabitWeek(item, startOn))
          .filter(({ target }) => target > 0),
      };
    });
    return { startOn: startOnText, focuses, tasks: tasks.map(processTask) };
  }

  @Put('week/:startOn')
  @HttpCode(204)
  async saveWeek(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    const userId = req.user.id;
    const startOn = processMonday(startOnText);
    const { focusIds } = (body ?? {}) as { focusIds?: unknown };
    if (
      !Array.isArray(focusIds) ||
      focusIds.length > MAX_FOCUS_COUNT ||
      new Set(focusIds).size !== focusIds.length ||
      !focusIds.every((id): id is string => typeof id === 'string' && UUID.test(id))
    ) {
      throw new BadRequestException(`집중할 목표는 ${MAX_FOCUS_COUNT}개까지 고를 수 있습니다`);
    }
    const where = { userId, id: { in: focusIds } };
    const [goalCount, habitCount] = await Promise.all([this.prisma.goal.count({ where }), this.prisma.habit.count({ where })]);
    if (goalCount + habitCount !== focusIds.length) throw new BadRequestException('목표가 없습니다');

    await this.prisma.plan.upsert({
      where: { userId_period_startOn: { userId, period: 'WEEK', startOn } },
      create: { userId, period: 'WEEK', startOn, focusIds },
      update: { focusIds },
    });
  }
}
