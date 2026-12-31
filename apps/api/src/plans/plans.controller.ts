import { BadRequestException, Body, Controller, Get, HttpCode, Param, Put, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { BODY_METRICS, processFillFat, processIsBodyMeasure } from '../body/body-metrics.js';
import { processGoalTitle } from '../goals/goal-id.js';
import { processPercent, processSubgoalRatio } from '../goals/goal-progress.js';
import { HABIT_INCLUDE, processHabitWeek, processUndoneLogIds } from '../habits/habits.controller.js';
import { PrismaService } from '../prisma.service.js';
import { processProgress, processStudyRatio } from '../studies/study-progress.js';
import { DAY, processDate, processToday, processWeekStart, SEOUL_OFFSET } from '../tasks/task-date.js';
import { UUID } from '../client-id.js';
import { processTask, TASK_INCLUDE, TASK_ORDER } from '../tasks/tasks.controller.js';

const MAX_FOCUS_COUNT = 3;
const MAX_LINE_LENGTH = 200;
const MAX_BOOK_TARGET = 1000;

const processMonday = (value: string) => {
  const date = processDate(value);
  if (processWeekStart(date).getTime() !== date.getTime()) throw new BadRequestException('한 주는 월요일에 시작합니다');
  return date;
};

const processMonthStart = (value: string) => {
  const date = processDate(value);
  if (date.getUTCDate() !== 1) throw new BadRequestException('한 달은 1일에 시작합니다');
  return date;
};

const processYearStart = (value: string) => {
  const date = processMonthStart(value);
  if (date.getUTCMonth() !== 0) throw new BadRequestException('한 해는 1월 1일에 시작합니다');
  return date;
};

const PARENT_INCLUDE = { parent: { select: { title: true } } };

const READING_UNITS = { PAGE: '쪽', PERCENT: '%', MINUTE: '분', EPISODE: '화' };

const processDateText = (date: Date) => date.toISOString().slice(0, 10);

const processLine = (value: unknown) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > MAX_LINE_LENGTH) {
    throw new BadRequestException(`한 줄은 ${MAX_LINE_LENGTH}자까지 쓸 수 있습니다`);
  }
  return value.trim() || null;
};

@Controller('plans')
@UseGuards(LoginGuard)
export class PlansController {
  constructor(private readonly prisma: PrismaService) {}

  private async processFocusIds(focusIds: unknown, userId: string) {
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
    return focusIds;
  }

  // 한 일은 끝낸 할 일과 습관을 한 날이다. 하루 목표를 덜 채운 날은 세지 않는다
  private async processDone(userId: string, date: { gte: Date; lt: Date }) {
    const [habits, events] = await Promise.all([
      this.prisma.habit.findMany({ where: { userId }, include: HABIT_INCLUDE, orderBy: { createdAt: 'asc' } }),
      this.prisma.activityEvent.findMany({ where: { userId, date, type: { in: ['TASK', 'HABIT_LOG'] } } }),
    ]);
    const undoneIds = habits.flatMap(processUndoneLogIds);
    return { habits, doneEvents: events.filter(({ refId }) => !undoneIds.includes(refId)) };
  }

  /** 그 기간에 남긴 독서, 공부, 습관, 회사에서 한 일. 하루에 여러 번 읽은 책은 한 줄로 묶는다 */
  private async processRecords(userId: string, date: { gte: Date; lt: Date }) {
    const [readings, studies, habits, careers] = await Promise.all([
      this.prisma.readingLog.groupBy({
        by: ['date', 'bookId'],
        where: { userId, date },
        _max: { endValue: true },
        orderBy: { date: 'asc' },
      }),
      this.prisma.studyLog.findMany({
        where: { userId, date },
        select: { id: true, date: true, startValue: true, endValue: true, study: { select: { id: true, title: true, unit: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.habitLog.findMany({
        where: { date, habit: { userId } },
        select: { id: true, date: true, amount: true, habit: { select: { id: true, title: true, unit: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.careerLog.findMany({
        where: { date, career: { userId } },
        select: { id: true, date: true, title: true, career: { select: { id: true, company: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    const books = await this.prisma.book.findMany({
      where: { userId, id: { in: readings.map(({ bookId }) => bookId) } },
      select: { id: true, title: true, progressUnit: true },
    });
    return [
      ...readings.map(({ date: day, bookId, _max }) => {
        const book = books.find(({ id }) => id === bookId)!;
        return {
          id: `${processDateText(day)}-${bookId}`,
          type: 'READING',
          date: processDateText(day),
          /** 눌렀을 때 열 책, 공부, 습관, 경력 */
          targetId: bookId,
          title: book.title,
          detail: `${_max.endValue}${READING_UNITS[book.progressUnit]}까지`,
        };
      }),
      ...studies.map(({ id, date: day, startValue, endValue, study }) => ({
        id,
        type: 'STUDY',
        date: processDateText(day),
        targetId: study.id,
        title: study.title,
        detail: endValue === null ? null : `${startValue === endValue ? '' : `${startValue}~`}${endValue}${study.unit}`,
      })),
      ...habits.map(({ id, date: day, amount, habit }) => ({
        id,
        type: 'HABIT',
        date: processDateText(day),
        targetId: habit.id,
        title: habit.title,
        detail: amount === null ? null : `${amount}${habit.unit ?? ''}`,
      })),
      ...careers.map(({ id, date: day, title, career }) => ({
        id,
        type: 'CAREER',
        date: processDateText(day),
        targetId: career.id,
        title,
        detail: career.company,
      })),
    ];
  }

  private async processSavePlan(userId: string, period: 'MONTH' | 'YEAR', startOn: Date, body: unknown) {
    const input = (body ?? {}) as { focusIds?: unknown; resolution?: unknown };
    const data = {
      focusIds: await this.processFocusIds(input.focusIds, userId),
      resolution: processLine(input.resolution),
    };
    await this.prisma.plan.upsert({
      where: { userId_period_startOn: { userId, period, startOn } },
      create: { userId, period, startOn, ...data },
      update: data,
    });
  }

  @Get('week/:startOn')
  async getWeek(@Req() req: LoginRequest, @Param('startOn') startOnText: string) {
    const userId = req.user.id;
    const startOn = processMonday(startOnText);
    const nextStartOn = new Date(startOn.getTime() + 7 * DAY);
    const period = { gte: startOn, lt: nextStartOn };
    const [plan, tasks, goals, { habits, doneEvents }, doneTasks] = await Promise.all([
      this.prisma.plan.findUnique({ where: { userId_period_startOn: { userId, period: 'WEEK', startOn } } }),
      this.prisma.task.findMany({
        where: { userId, date: period },
        include: TASK_INCLUDE,
        orderBy: TASK_ORDER,
      }),
      this.prisma.goal.findMany({ where: { userId }, include: PARENT_INCLUDE }),
      this.processDone(userId, period),
      this.prisma.task.findMany({
        where: {
          userId,
          doneAt: { gte: new Date(startOn.getTime() - SEOUL_OFFSET), lt: new Date(nextStartOn.getTime() - SEOUL_OFFSET) },
        },
        select: { id: true, title: true, doneAt: true },
        orderBy: { doneAt: 'asc' },
      }),
    ]);

    // 상위 프로젝트는 하위의 것까지 센다
    const processGoalIds = (id: string) => [id, ...goals.filter(({ parentId }) => parentId === id).map((child) => child.id)];

    // 프로젝트는 그 주의 할 일과 연결한 습관으로, 습관은 그 주에 한 날로 얼마나 했는지 본다
    const focuses = (plan?.focusIds ?? []).flatMap((id) => {
      const habit = habits.find((item) => item.id === id);
      if (habit)
        return {
          id,
          type: 'HABIT',
          title: habit.title,
          taskCount: 0,
          doneCount: 0,
          habits: [processHabitWeek(habit, startOn)],
          isOngoing: processHabitWeek(habit, nextStartOn).target > 0,
        };
      const goal = goals.find((item) => item.id === id);
      if (!goal) return [];
      const goalIds = processGoalIds(id);
      const goalTasks = tasks.filter(({ goalId }) => goalId && goalIds.includes(goalId));
      return {
        id,
        type: 'GOAL',
        title: processGoalTitle(goal),
        taskCount: goalTasks.length,
        doneCount: goalTasks.filter(({ doneAt }) => doneAt).length,
        habits: habits
          .filter(({ goalId }) => goalId && goalIds.includes(goalId))
          .map((item) => processHabitWeek(item, startOn))
          .filter(({ target }) => target > 0),
        isOngoing: goal.status === 'ACTIVE',
      };
    });

    const focusIds = focuses.flatMap(({ id }) => processGoalIds(id));
    const others = new Map<string, number>();
    let focusDoneCount = 0;
    for (const { type, refId, goalId } of doneEvents) {
      const habit = habits.find(({ logs }) => logs.some(({ id }) => id === refId));
      if (focusIds.some((id) => id === goalId || id === habit?.id)) {
        focusDoneCount += 1;
        continue;
      }
      const goal = goals.find(({ id }) => id === goalId);
      const isDeleted = goalId || type === 'HABIT_LOG';
      const title =
        (goal && processGoalTitle(goal)) ?? habit?.title ?? (isDeleted ? '삭제한 목표' : '프로젝트 없는 할 일');
      others.set(title, (others.get(title) ?? 0) + 1);
    }

    return {
      startOn: startOnText,
      focuses,
      tasks: tasks.map(processTask),
      /** 날짜가 다른 주여도 그 주에 끝낸 할 일 */
      doneTasks,
      doneCount: doneEvents.length,
      focusDoneCount,
      /** 집중할 목표가 아닌 곳에 한 일 */
      others: [...others].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count),
      good: plan?.good ?? null,
      change: plan?.change ?? null,
      isReviewed: !!plan?.reviewedAt,
    };
  }

  @Put('week/:startOn')
  @HttpCode(204)
  async saveWeek(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    const userId = req.user.id;
    const startOn = processMonday(startOnText);
    const focusIds = await this.processFocusIds((body as { focusIds?: unknown } | undefined)?.focusIds, userId);
    await this.prisma.plan.upsert({
      where: { userId_period_startOn: { userId, period: 'WEEK', startOn } },
      create: { userId, period: 'WEEK', startOn, focusIds },
      update: { focusIds },
    });
  }

  // 돌아보기를 마치면서 다음 주에 집중할 목표도 함께 정한다. 보내지 않으면 다음 주는 그대로 둔다
  @Put('week/:startOn/review')
  @HttpCode(204)
  async saveReview(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    const userId = req.user.id;
    const startOn = processMonday(startOnText);
    if (startOn.getTime() + 6 * DAY > processToday().getTime())
      throw new BadRequestException('돌아보기는 일요일부터 할 수 있습니다');
    const input = (body ?? {}) as { good?: unknown; change?: unknown; nextFocusIds?: unknown };
    const review = { good: processLine(input.good), change: processLine(input.change), reviewedAt: new Date() };
    const nextFocusIds = input.nextFocusIds === undefined ? undefined : await this.processFocusIds(input.nextFocusIds, userId);
    const nextStartOn = new Date(startOn.getTime() + 7 * DAY);

    await this.prisma.$transaction(async (tx) => {
      await tx.plan.upsert({
        where: { userId_period_startOn: { userId, period: 'WEEK', startOn } },
        create: { userId, period: 'WEEK', startOn, focusIds: [], ...review },
        update: review,
      });
      if (!nextFocusIds) return;
      await tx.plan.upsert({
        where: { userId_period_startOn: { userId, period: 'WEEK', startOn: nextStartOn } },
        create: { userId, period: 'WEEK', startOn: nextStartOn, focusIds: nextFocusIds },
        update: { focusIds: nextFocusIds },
      });
    });
  }

  @Get('month/:startOn')
  async getMonth(@Req() req: LoginRequest, @Param('startOn') startOnText: string) {
    const userId = req.user.id;
    const startOn = processMonthStart(startOnText);
    const nextStartOn = new Date(Date.UTC(startOn.getUTCFullYear(), startOn.getUTCMonth() + 1, 1));
    const [plan, goals, tasks, studies, bodyLogs, { habits, doneEvents }] = await Promise.all([
      this.prisma.plan.findUnique({ where: { userId_period_startOn: { userId, period: 'MONTH', startOn } } }),
      this.prisma.goal.findMany({
        where: { userId },
        include: { ...PARENT_INCLUDE, logs: { orderBy: { date: 'desc' } } },
        orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.task.findMany({
        where: { userId, goalId: { not: null }, repeatRule: null },
        select: { goalId: true, doneAt: true },
      }),
      this.prisma.study.findMany({ where: { userId, goalId: { not: null } }, include: { logs: true } }),
      this.prisma.bodyLog.findMany({ where: { userId }, orderBy: { date: 'desc' } }).then((logs) => logs.map(processFillFat)),
      this.processDone(userId, { gte: startOn, lt: nextStartOn }),
    ]);

    // 그 날이 시작할 때의 진행률. 할 일을 새로 추가해도 전보다 줄어 보이지 않게, 할 일의 수는 지금 것으로 센다
    const processPercentBefore = (
      { id, measure, startValue, targetValue, logs }: (typeof goals)[number],
      date: Date,
    ): number | null => {
      if (measure === 'SUBGOALS') {
        const ratio = processSubgoalRatio(
          goals
            .filter(({ parentId }) => parentId === id)
            .map((child) => ({
              // 그 뒤에 완료한 하위는 그때의 진행률로 센다
              status: child.doneOn && child.doneOn >= date ? 'ACTIVE' : child.status,
              percent: processPercentBefore(child, date),
            })),
        );
        return ratio === null ? null : processPercent(ratio);
      }
      if (measure === 'STUDIES') {
        const ratio = processStudyRatio(
          studies
            .filter(({ goalId }) => goalId === id)
            .map(({ status, doneOn, total, logs }) => ({
              status: doneOn && doneOn >= date ? 'ACTIVE' : status,
              percent: processProgress(
                total,
                logs.filter((log) => log.date < date),
              ).percent,
            })),
        );
        return ratio === null ? null : processPercent(ratio);
      }
      if (measure === 'TASKS') {
        const goalTasks = tasks.filter(({ goalId }) => goalId === id);
        const startAt = date.getTime() - SEOUL_OFFSET;
        const doneCount = goalTasks.filter(({ doneAt }) => doneAt && doneAt.getTime() < startAt).length;
        return goalTasks.length ? processPercent(doneCount / goalTasks.length) : null;
      }
      const field = processIsBodyMeasure(measure) ? BODY_METRICS[measure].field : null;
      const value = field
        ? bodyLogs.find((log) => log.date < date && log[field] !== null)?.[field]
        : logs.find((log) => log.date < date)?.value;
      return processPercent(((value ?? startValue!) - startValue!) / (targetValue! - startValue!));
    };
    const progresses = goals
      .filter((goal) => goal.startOn < nextStartOn && (goal.dueOn >= startOn || goal.status === 'ACTIVE'))
      .map((goal) => ({
        id: goal.id,
        title: processGoalTitle(goal),
        isActive: goal.status === 'ACTIVE',
        from: processPercentBefore(goal, startOn),
        to: processPercentBefore(goal, nextStartOn),
      }));

    const focuses = (plan?.focusIds ?? []).flatMap((id) => {
      const goal = goals.find((item) => item.id === id);
      if (goal) return { id, type: 'GOAL', title: processGoalTitle(goal), count: 0 };
      const habit = habits.find((item) => item.id === id);
      if (!habit) return [];
      const count = doneEvents.filter(({ refId }) => habit.logs.some((log) => log.id === refId)).length;
      return { id, type: 'HABIT', title: habit.title, count };
    });

    // 달의 처음과 끝이 든 주는 이 달의 날만 센다
    const weeks = [];
    for (let from = startOn; from < nextStartOn; ) {
      const next = new Date(Math.min(processWeekStart(from).getTime() + 7 * DAY, nextStartOn.getTime()));
      const count = doneEvents.filter(({ date }) => date >= from && date < next).length;
      weeks.push({ startOn: processDateText(from), endOn: processDateText(new Date(next.getTime() - DAY)), count });
      from = next;
    }

    const today = processToday();
    return {
      startOn: startOnText,
      resolution: plan?.resolution ?? null,
      focuses,
      progresses: progresses.filter(({ isActive, from, to }) => isActive || from !== to),
      weeks,
      dues: goals
        .filter(({ status, dueOn }) => status === 'ACTIVE' && dueOn >= today && dueOn >= startOn)
        .map((goal) => ({ id: goal.id, title: processGoalTitle(goal), dueOn: processDateText(goal.dueOn) })),
    };
  }

  @Put('month/:startOn')
  @HttpCode(204)
  async saveMonth(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    await this.processSavePlan(req.user.id, 'MONTH', processMonthStart(startOnText), body);
  }

  @Get('calendar/:startOn')
  async getCalendar(@Req() req: LoginRequest, @Param('startOn') startOnText: string) {
    const userId = req.user.id;
    // 한 달 표는 앞뒤 달의 날까지 길어야 6주다
    const firstOn = processWeekStart(processMonthStart(startOnText));
    const period = { gte: firstOn, lt: new Date(firstOn.getTime() + 42 * DAY) };
    const [records, tasks, goals] = await Promise.all([
      this.processRecords(userId, period),
      this.prisma.task.findMany({ where: { userId, date: period }, include: TASK_INCLUDE, orderBy: TASK_ORDER }),
      this.prisma.goal.findMany({
        where: { userId, status: 'ACTIVE', startOn: { lt: period.lt }, dueOn: { gte: period.gte } },
        include: { ...PARENT_INCLUDE, milestones: { orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }] } },
        orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);
    return {
      startOn: startOnText,
      records,
      tasks: tasks.map(processTask),
      goals: goals.map(({ id, title, parent, startOn, dueOn, milestones }) => ({
        id,
        title,
        parent,
        startOn: processDateText(startOn),
        dueOn: processDateText(dueOn),
        milestones: milestones.map((item) => ({ id: item.id, title: item.title, dueOn: processDateText(item.dueOn) })),
      })),
    };
  }

  @Get('year/:startOn')
  async getYear(@Req() req: LoginRequest, @Param('startOn') startOnText: string) {
    const userId = req.user.id;
    const startOn = processYearStart(startOnText);
    const period = { gte: startOn, lt: new Date(Date.UTC(startOn.getUTCFullYear() + 1, 0, 1)) };
    const [plan, goals, recordedDays, bookCount, { habits, doneEvents }] = await Promise.all([
      this.prisma.plan.findUnique({ where: { userId_period_startOn: { userId, period: 'YEAR', startOn } } }),
      this.prisma.goal.findMany({ where: { userId }, include: PARENT_INCLUDE, orderBy: [{ doneOn: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.activityEvent.groupBy({ by: ['date'], where: { userId, date: period }, orderBy: { date: 'asc' } }),
      this.prisma.book.count({ where: { userId, status: 'FINISHED', finishedOn: period } }),
      this.processDone(userId, period),
    ]);

    const focuses = (plan?.focusIds ?? []).flatMap((id) => {
      const goal = goals.find((item) => item.id === id);
      if (goal) {
        const doneOn = goal.doneOn && processDateText(goal.doneOn);
        return { id, type: 'GOAL', title: processGoalTitle(goal), dueOn: processDateText(goal.dueOn), doneOn, count: 0 };
      }
      const habit = habits.find((item) => item.id === id);
      if (!habit) return [];
      const count = doneEvents.filter(({ refId }) => habit.logs.some((log) => log.id === refId)).length;
      return { id, type: 'HABIT', title: habit.title, dueOn: null, doneOn: null, count };
    });
    const taskCount = doneEvents.filter(({ type }) => type === 'TASK').length;

    return {
      startOn: startOnText,
      resolution: plan?.resolution ?? null,
      focuses,
      /** 할 일, 습관, 독서, 공부, 숫자, 체성분 중 무엇이든 기록한 날 */
      recordedDays: recordedDays.map(({ date }) => processDateText(date)),
      doneGoals: goals.flatMap(({ id, title, parent, doneOn }) =>
        doneOn && doneOn >= period.gte && doneOn < period.lt ? { id, title: processGoalTitle({ title, parent }), doneOn: processDateText(doneOn) } : [],
      ),
      /** 올해 다 읽은 책 */
      bookCount,
      bookTarget: plan?.bookTarget ?? null,
      taskCount,
      habitCount: doneEvents.length - taskCount,
    };
  }

  @Put('year/:startOn')
  @HttpCode(204)
  async saveYear(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    await this.processSavePlan(req.user.id, 'YEAR', processYearStart(startOnText), body);
  }

  // 서재에서 정하므로 올해의 목표나 다짐과 따로 저장한다
  @Put('year/:startOn/book-target')
  @HttpCode(204)
  async saveBookTarget(@Req() req: LoginRequest, @Param('startOn') startOnText: string, @Body() body: unknown) {
    const userId = req.user.id;
    const startOn = processYearStart(startOnText);
    const { bookTarget } = (body ?? {}) as { bookTarget?: unknown };
    if (typeof bookTarget !== 'number' || !Number.isInteger(bookTarget) || bookTarget < 1 || bookTarget > MAX_BOOK_TARGET) {
      throw new BadRequestException(`독서 목표는 1권부터 ${MAX_BOOK_TARGET}권까지 정할 수 있습니다`);
    }
    await this.prisma.plan.upsert({
      where: { userId_period_startOn: { userId, period: 'YEAR', startOn } },
      create: { userId, period: 'YEAR', startOn, bookTarget },
      update: { bookTarget },
    });
  }
}
