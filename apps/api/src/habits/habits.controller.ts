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
import { PrismaService } from '../prisma.service.js';
import { DAY, processDate, processToday, processWeekStart } from '../tasks/task-date.js';

const MAX_DURATION_DAYS = 3650;
const MAX_INTERVAL_DAYS = 365;
const MAX_UNIT_LENGTH = 10;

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

const HABIT_INCLUDE = {
  targets: { orderBy: { weekStartOn: 'desc' } },
  logs: { orderBy: { date: 'asc' } },
} satisfies Prisma.HabitInclude;

const processHabit = (habit: Prisma.HabitGetPayload<{ include: typeof HABIT_INCLUDE }>) => {
  const { id, title, startOn, durationDays, unit, step, targets } = habit;
  const { frequency, weekdays, weeklyCount, intervalDays, dailyAmount } = targets[0];
  const logs = habit.logs.map(({ date, amount }) => {
    // 그 주에 쓰던 하루 목표로 판단한다. 습관을 만들기 전의 주에는 처음 목표를 쓴다
    const target = targets.find(({ weekStartOn }) => weekStartOn <= date) ?? targets.at(-1)!;
    const isDone = amount === null || target.dailyAmount === null || amount >= target.dailyAmount;
    return { date: date.toISOString().slice(0, 10), amount, isDone };
  });
  return {
    id,
    title,
    startOn: startOn.toISOString().slice(0, 10),
    durationDays,
    frequency,
    weekdays,
    weeklyCount,
    intervalDays,
    dailyAmount,
    unit,
    step,
    doneCount: logs.filter(({ isDone }) => isDone).length,
    logs,
  };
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
    const weekStartOn = processWeekStart(processToday());
    const { id } = await this.prisma.habit.create({
      data: { ...habit, userId: req.user.id, targets: { create: { ...target, weekStartOn } } },
    });
    return { id };
  }

  // 바꾼 빈도와 하루 목표는 이번 주부터 적용한다
  @Put(':id')
  @HttpCode(204)
  async updateHabit(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const { habit, target } = processHabitInput(body);
    if (!(await this.prisma.habit.findUnique({ where }))) throw new NotFoundException('습관이 없습니다');
    const weekStartOn = processWeekStart(processToday());
    await this.prisma.habit.update({
      where,
      data: {
        ...habit,
        targets: {
          upsert: {
            where: { habitId_weekStartOn: { habitId: id, weekStartOn } },
            create: { ...target, weekStartOn },
            update: target,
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
    const { startOn, durationDays, targets } = habit;
    if (date < startOn || (durationDays && date.getTime() >= startOn.getTime() + durationDays * DAY)) {
      throw new BadRequestException('습관을 하는 기간이 아닙니다');
    }
    const amount = targets[0].dailyAmount === null ? null : processAmount((body as { amount?: unknown } | undefined)?.amount);

    await this.prisma.$transaction(async (tx) => {
      const log = await tx.habitLog.upsert({
        where: { habitId_date: { habitId: id, date } },
        create: { habitId: id, date, amount },
        update: { amount },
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
