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
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import type { Prisma } from '../generated/prisma/client.js';
import { processTitle, processValue } from '../goals/goals.controller.js';
import { processGoalId } from '../goals/goal-id.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processDate, processToday, processWeekStart } from '../tasks/task-date.js';

const MAX_DURATION_DAYS = 3650;
const MAX_INTERVAL_DAYS = 365;
const MAX_UNIT_LENGTH = 10;
const MAX_NOTE_LENGTH = 100;

const processCount = (value: unknown, min: number, max: number, name: string) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new BadRequestException(`${name}: ${min}부터 ${max}까지 정할 수 있습니다`);
  }
  return value;
};

const processAmount = (value: unknown) => {
  const amount = processValue(value);
  if (amount <= 0) throw new BadRequestException('양은 0보다 커야 합니다');
  return amount;
};

// 고른 빈도에 쓰지 않는 값은 비운다
const processFrequencyInput = (input: Record<string, unknown>) => {
  const { frequency, weekdays } = input;
  const empty = { weekdays: [] as number[], weeklyCount: null, intervalDays: null };
  if (frequency === 'DAYS') {
    if (!Array.isArray(weekdays) || !weekdays.length) throw new BadRequestException('요일을 하나 이상 골라 주세요');
    const days = weekdays.map((day) => processCount(day, 1, 7, '요일'));
    return { ...empty, frequency, weekdays: [...new Set(days)].sort() } as const;
  }
  if (frequency === 'WEEKLY') {
    return { ...empty, frequency, weeklyCount: processCount(input.weeklyCount, 1, 7, '주간 횟수') } as const;
  }
  if (frequency === 'INTERVAL') {
    return { ...empty, frequency, intervalDays: processCount(input.intervalDays, 2, MAX_INTERVAL_DAYS, '반복 간격') } as const;
  }
  throw new BadRequestException('빈도가 올바르지 않습니다');
};

const processHabitInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const { unit = null, durationDays = null, dailyAmount = null } = input;
  if (unit !== null && (typeof unit !== 'string' || unit.length > MAX_UNIT_LENGTH)) {
    throw new BadRequestException(`단위는 ${MAX_UNIT_LENGTH}자까지 쓸 수 있습니다`);
  }
  const hasAmount = dailyAmount !== null;
  return {
    habit: {
      title: processTitle(input.title),
      startOn: processDate(input.startOn),
      durationDays: durationDays === null ? null : processCount(durationDays, 1, MAX_DURATION_DAYS, '목표 일수'),
      unit: (hasAmount && unit?.trim()) || null,
      step: hasAmount ? processAmount(input.step ?? 1) : 1,
    },
    target: { ...processFrequencyInput(input), dailyAmount: hasAmount ? processAmount(dailyAmount) : null },
  };
};

// 보내지 않으면 undefined라서 전에 쓴 메모가 그대로 남는다
const processNote = (value: unknown) => {
  if (value === undefined) return undefined;
  if (value !== null && (typeof value !== 'string' || value.length > MAX_NOTE_LENGTH)) {
    throw new BadRequestException(`메모는 ${MAX_NOTE_LENGTH}자까지 쓸 수 있습니다`);
  }
  return value?.trim() || null;
};

export const HABIT_INCLUDE = {
  goal: { select: { id: true, title: true } },
  targets: { orderBy: { weekStartOn: 'desc' } },
  logs: { orderBy: { date: 'asc' } },
} satisfies Prisma.HabitInclude;

type HabitWithLogs = Prisma.HabitGetPayload<{ include: typeof HABIT_INCLUDE }>;

// 그 주에 해야 하는 날의 수. 시작하거나 끝나는 주는 습관을 하는 날만 센다
const processWeekTarget = ({ startOn, durationDays, targets }: HabitWithLogs, week: number) => {
  const { frequency, weekdays, weeklyCount, intervalDays } =
    targets.find(({ weekStartOn }) => weekStartOn.getTime() <= week) ?? targets.at(-1)!;
  const start = startOn.getTime();
  const end = durationDays ? start + durationDays * DAY : Infinity;
  const days = [1, 2, 3, 4, 5, 6, 7].filter((day) => {
    const time = week + (day - 1) * DAY;
    return time >= start && time < end;
  });
  if (frequency === 'WEEKLY') return Math.min(weeklyCount!, days.length);
  if (frequency === 'DAYS') return days.filter((day) => weekdays.includes(day)).length;
  return days.filter((day) => (week + (day - 1) * DAY - start) % (intervalDays! * DAY) === 0).length;
};

const processIsPaused = ({ targets }: HabitWithLogs, week: number) =>
  targets.find(({ weekStartOn }) => weekStartOn.getTime() <= week)?.isPaused ?? false;

// 이번 주부터 거꾸로, 목표를 채운 주가 몇 주 이어졌는지 센다
const processStreakWeeks = (habit: HabitWithLogs, doneDates: string[]) => {
  const doneWeeks = doneDates.map((date) => processWeekStart(new Date(date)).getTime());
  const thisWeek = processWeekStart(processToday()).getTime();
  const firstWeek = processWeekStart(habit.startOn).getTime();
  let streak = 0;
  for (let week = thisWeek; week >= firstWeek; week -= 7 * DAY) {
    const target = processWeekTarget(habit, week);
    if (!target || processIsPaused(habit, week)) continue;
    if (doneWeeks.filter((done) => done === week).length >= target) streak += 1;
    // 이번 주는 아직 채울 수 있고, 쉬다가 다시 시작한 첫 주는 남은 날이 모자랄 수 있어 끊지 않는다
    else if (week !== thisWeek && !processIsPaused(habit, week - 7 * DAY)) break;
  }
  return streak;
};

// 그 주에 쓰던 하루 목표로 판단한다. 습관을 만들기 전의 주에는 처음 목표를 쓴다
const processIsLogDone = ({ targets }: HabitWithLogs, { date, amount }: HabitWithLogs['logs'][number]) => {
  const { dailyAmount } = targets.find(({ weekStartOn }) => weekStartOn <= date) ?? targets.at(-1)!;
  return amount === null || dailyAmount === null || amount >= dailyAmount;
};

/** 하루 목표를 덜 채운 기록 */
export const processUndoneLogIds = (habit: HabitWithLogs) =>
  habit.logs.filter((log) => !processIsLogDone(habit, log)).map(({ id }) => id);

const processHabit = (habit: HabitWithLogs) => {
  const { id, title, isReading, startOn, durationDays, unit, step, goal, targets } = habit;
  const { frequency, weekdays, weeklyCount, intervalDays, dailyAmount, isPaused } = targets[0];
  const logs = habit.logs.map((log) => ({
    date: log.date.toISOString().slice(0, 10),
    amount: log.amount,
    note: log.note,
    isDone: processIsLogDone(habit, log),
  }));
  const doneDates = logs.filter(({ isDone }) => isDone).map(({ date }) => date);
  return {
    id,
    title,
    isReading,
    startOn: startOn.toISOString().slice(0, 10),
    durationDays,
    frequency,
    weekdays,
    weeklyCount,
    intervalDays,
    dailyAmount,
    unit,
    step,
    goal,
    isPaused,
    weekTarget: processWeekTarget(habit, processWeekStart(processToday()).getTime()),
    streakWeeks: processStreakWeeks(habit, doneDates),
    doneCount: doneDates.length,
    logs,
  };
};

/** 그 주의 목표와 한 날의 수. 쉬는 주의 목표는 0이다 */
export const processHabitWeek = (habit: HabitWithLogs, weekStartOn: Date) => {
  const week = weekStartOn.getTime();
  const processIsInWeek = (date: string) => processWeekStart(new Date(date)).getTime() === week;
  return {
    id: habit.id,
    title: habit.title,
    target: processIsPaused(habit, week) ? 0 : processWeekTarget(habit, week),
    count: processHabit(habit).logs.filter(({ date, isDone }) => isDone && processIsInWeek(date)).length,
  };
};

/** 오늘 할 차례인데 아직 하지 않은 습관인지. 주에 며칠인 습관은 이번 주 목표를 채우면 남지 않은 것으로 본다 */
export const processIsLeft = (habit: HabitWithLogs, today: Date) => {
  const { startOn, durationDays, targets } = habit;
  const { frequency, weekdays, intervalDays, isPaused } = targets[0];
  const days = (today.getTime() - startOn.getTime()) / DAY;
  if (isPaused || days < 0 || (durationDays && days >= durationDays)) return false;
  if (habit.logs.some((log) => log.date.getTime() === today.getTime() && processIsLogDone(habit, log))) return false;
  if (frequency === 'DAYS') return weekdays.includes(today.getUTCDay() || 7);
  if (frequency === 'INTERVAL') return days % intervalDays! === 0;
  const { target, count } = processHabitWeek(habit, processWeekStart(today));
  return count < target;
};

@Controller('habits')
@UseGuards(LoginGuard)
export class HabitsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHabits(@Req() req: LoginRequest) {
    const today = processToday();
    // 월요일에는 어제가 지난주라서 하루 더 앞에서부터 보낸다
    const from = new Date(Math.min(processWeekStart(today).getTime(), today.getTime() - DAY)).toISOString().slice(0, 10);
    const habits = await this.prisma.habit.findMany({
      where: { userId: req.user.id },
      include: HABIT_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return habits.map(processHabit).map((habit) => ({ ...habit, logs: habit.logs.filter(({ date }) => date >= from) }));
  }

  // 달력에서 지난 기록을 보고 고칠 수 있게 모든 기록을 보낸다
  @Get(':id')
  async getHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const habit = await this.prisma.habit.findUnique({ where: { id, userId: req.user.id }, include: HABIT_INCLUDE });
    if (!habit) throw new NotFoundException('습관이 없습니다');
    return processHabit(habit);
  }

  @Post()
  async createHabit(@Req() req: LoginRequest, @Body() body: unknown) {
    const { habit, target } = processHabitInput(body);
    const goalId = await processGoalId(this.prisma, body, req.user.id);
    const weekStartOn = processWeekStart(processToday());
    const { id } = await this.prisma.habit.create({
      data: { ...habit, goalId, userId: req.user.id, targets: { create: { ...target, weekStartOn } } },
    });
    return { id };
  }

  // 바꾼 빈도와 하루 목표는 이번 주부터 적용한다. 프로젝트를 바꾸면 지금까지 한 것도 새 프로젝트의 활동이 된다
  @Put(':id')
  @HttpCode(204)
  async updateHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const { habit, target } = processHabitInput(body);
    const saved = await this.prisma.habit.findUnique({ where, include: HABIT_INCLUDE });
    if (!saved) throw new NotFoundException('습관이 없습니다');
    if (saved.isReading && (habit.title !== saved.title || habit.durationDays || target.dailyAmount)) {
      throw new BadRequestException('독서 습관은 빈도와 프로젝트만 바꿀 수 있습니다');
    }
    const goalId = await processGoalId(this.prisma, body, req.user.id);
    const weekStartOn = processWeekStart(processToday());
    await this.prisma.$transaction([
      this.prisma.habit.update({
        where,
        data: {
          ...habit,
          goalId,
          targets: {
            upsert: {
              where: { habitId_weekStartOn: { habitId: id, weekStartOn } },
              create: { ...target, weekStartOn, isPaused: saved.targets[0].isPaused },
              update: target,
            },
          },
        },
      }),
      this.prisma.activityEvent.updateMany({
        where: { userId: req.user.id, type: 'HABIT_LOG', refId: { in: saved.logs.map((log) => log.id) } },
        data: { goalId },
      }),
    ]);
  }

  // 이번 주부터 쉬거나 다시 시작한다
  @Put(':id/paused')
  @HttpCode(204)
  async updatePaused(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { isPaused } = (body ?? {}) as Record<string, unknown>;
    if (typeof isPaused !== 'boolean') throw new BadRequestException('쉴지 다시 시작할지 정해 주세요');
    const habit = await this.prisma.habit.findUnique({ where: { id, userId: req.user.id }, include: HABIT_INCLUDE });
    if (!habit) throw new NotFoundException('습관이 없습니다');
    const { id: _, ...target } = habit.targets[0];
    const weekStartOn = processWeekStart(processToday());
    await this.prisma.habitTarget.upsert({
      where: { habitId_weekStartOn: { habitId: id, weekStartOn } },
      create: { ...target, weekStartOn, isPaused },
      update: { isPaused },
    });
  }

  // 이미 한 일은 활동 기록에 남는다
  @Delete(':id')
  @HttpCode(204)
  async deleteHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.habit.deleteMany({ where: { id, userId: req.user.id, isReading: false } });
    if (count === 0) throw new NotFoundException('삭제할 수 있는 습관이 없습니다');
  }

  // 양을 채우는 습관은 그날 한 양 전체를 보낸다. 다시 보내면 그날의 양을 바꾼다
  @Put(':id/logs/:date')
  @HttpCode(204)
  async saveLog(
    @Req() req: LoginRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') dateText: string,
    @Body() body: unknown,
  ) {
    const userId = req.user.id;
    const date = processDate(dateText);
    if (date > processToday()) throw new BadRequestException('오지 않은 날은 기록할 수 없습니다');
    const habit = await this.prisma.habit.findUnique({
      where: { id, userId },
      include: { targets: { orderBy: { weekStartOn: 'desc' }, take: 1 } },
    });
    if (!habit) throw new NotFoundException('습관이 없습니다');
    if (habit.isReading) throw new BadRequestException('독서는 서재에서 기록합니다');
    const { startOn, durationDays, targets } = habit;
    if (date < startOn || (durationDays && date.getTime() >= startOn.getTime() + durationDays * DAY)) {
      throw new BadRequestException('습관을 하는 기간이 아닙니다');
    }
    const input = (body ?? {}) as Record<string, unknown>;
    const amount = targets[0].dailyAmount === null ? null : processAmount(input.amount);
    const note = processNote(input.note);

    await this.prisma.$transaction(async (tx) => {
      const log = await tx.habitLog.upsert({
        where: { habitId_date: { habitId: id, date } },
        create: { habitId: id, date, amount, note },
        update: { amount, note },
      });
      await tx.activityEvent.upsert({
        where: { type_refId: { type: 'HABIT_LOG', refId: log.id } },
        create: { userId, type: 'HABIT_LOG', date, refId: log.id, goalId: habit.goalId },
        update: {},
      });
    });
  }

  @Delete(':id/logs/:date')
  @HttpCode(204)
  async deleteLog(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Param('date') dateText: string) {
    const userId = req.user.id;
    const log = await this.prisma.habitLog.findFirst({
      where: { habitId: id, date: processDate(dateText), habit: { userId, isReading: false } },
    });
    if (!log) throw new NotFoundException('기록이 없습니다');
    await this.prisma.$transaction([
      this.prisma.habitLog.deleteMany({ where: { id: log.id } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'HABIT_LOG', refId: log.id } }),
    ]);
  }
}
