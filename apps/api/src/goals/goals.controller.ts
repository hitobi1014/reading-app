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
import { BODY_METRICS, processFillFat, processIsBodyMeasure } from '../body/body-metrics.js';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { BodyPurpose, type Goal, type GoalLog, GoalStatus, type Milestone, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { processTask, TASK_INCLUDE, TASK_ORDER } from '../tasks/tasks.controller.js';
import { UUID } from '../client-id.js';
import { processProgress as processStudyProgress, processStudyRatio } from '../studies/study-progress.js';
import { processNumberQuota, processProgress, processSubgoalRatio } from './goal-progress.js';

const MAX_TITLE_LENGTH = 100;
const MAX_MEMO_LENGTH = 5000;
const MAX_UNIT_LENGTH = 10;
const MAX_VALUE = 1_000_000_000;
const GOAL_ORDER = [{ dueOn: 'asc' as const }, { createdAt: 'asc' as const }];
const GOAL_INCLUDE = {
  parent: { select: { id: true, title: true, startOn: true, dueOn: true } },
  careerWork: { select: { career: { select: { id: true, company: true } } } },
};

type GoalWithRefs = Prisma.GoalGetPayload<{ include: typeof GOAL_INCLUDE }>;

const processIsStatus = (value: unknown): value is GoalStatus => Object.values(GoalStatus).some((status) => status === value);

const processIsPurpose = (value: unknown): value is BodyPurpose =>
  Object.values(BodyPurpose).some((purpose) => purpose === value);

export const processValue = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > MAX_VALUE) {
    throw new BadRequestException('숫자가 올바르지 않습니다');
  }
  return Math.round(value * 100) / 100;
};

export const processTitle = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim() || value.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`이름은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }
  return value.trim();
};

const processMilestoneInput = (body: unknown, goal: Goal, current?: Milestone) => {
  const input = (body ?? {}) as { title?: unknown; dueOn?: unknown };
  const title = processTitle(input.title === undefined ? current?.title : input.title);
  const dueOn = input.dueOn === undefined && current ? current.dueOn : processDate(input.dueOn);
  if (dueOn < goal.startOn || dueOn > goal.dueOn) {
    throw new BadRequestException('중간 목표의 날짜는 프로젝트 기간 안이어야 합니다');
  }
  return { title, dueOn };
};

const processLog = ({ date, value }: GoalLog) => ({ date: date.toISOString().slice(0, 10), value });

// 할 일이나 하위 프로젝트, 공부로 재면 숫자에만 쓰는 값은 비운다
const processMeasureInput = (body: unknown, parentId: string | null | undefined, current?: Goal) => {
  const input = (body ?? {}) as {
    measure?: unknown;
    unit?: unknown;
    startValue?: unknown;
    targetValue?: unknown;
    bodyPurpose?: unknown;
  };

  const picked = input.measure === undefined ? (current?.measure ?? 'TASKS') : input.measure;
  // 하위 프로젝트는 더 나눌 수 없어서 하위 프로젝트로 잴 수 없다
  const measure = parentId && picked === 'SUBGOALS' ? 'TASKS' : picked;
  if (measure === 'TASKS' || measure === 'SUBGOALS' || measure === 'STUDIES')
    return { measure, unit: null, startValue: null, targetValue: null, bodyPurpose: null } as const;
  if (measure !== 'NUMBER' && !processIsBodyMeasure(measure)) throw new BadRequestException('재는 방식이 올바르지 않습니다');

  const unit = input.unit === undefined ? (current?.unit ?? null) : input.unit;
  if (unit !== null && (typeof unit !== 'string' || unit.length > MAX_UNIT_LENGTH)) {
    throw new BadRequestException(`단위는 ${MAX_UNIT_LENGTH}자까지 쓸 수 있습니다`);
  }

  // 몸의 수치는 단위가 정해져 있다
  const isNumber = measure === 'NUMBER';
  const startValue = processValue(input.startValue === undefined ? current?.startValue : input.startValue);
  const targetValue = processValue(input.targetValue === undefined ? current?.targetValue : input.targetValue);
  if (startValue === targetValue) throw new BadRequestException('목표 값은 시작 값과 달라야 합니다');

  const purpose = input.bodyPurpose === undefined ? (current?.bodyPurpose ?? null) : input.bodyPurpose;
  if (purpose !== null && !processIsPurpose(purpose)) throw new BadRequestException('목적이 올바르지 않습니다');

  return {
    measure,
    unit: (isNumber && unit?.trim()) || null,
    startValue,
    targetValue,
    bodyPurpose: isNumber ? null : purpose,
  } as const;
};

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processGoalInput = (body: unknown, parentId: string | null | undefined, current?: Goal) => {
  const input = (body ?? {}) as {
    title?: unknown;
    memo?: unknown;
    status?: unknown;
    startOn?: unknown;
    dueOn?: unknown;
  };

  const title = processTitle(input.title === undefined ? current?.title : input.title);

  const memo = input.memo === undefined ? (current?.memo ?? null) : input.memo;
  if (memo !== null && (typeof memo !== 'string' || memo.length > MAX_MEMO_LENGTH)) {
    throw new BadRequestException(`메모는 ${MAX_MEMO_LENGTH}자까지 쓸 수 있습니다`);
  }

  const status = input.status === undefined ? (current?.status ?? 'ACTIVE') : input.status;
  if (!processIsStatus(status)) throw new BadRequestException('상태가 올바르지 않습니다');

  const startOn = input.startOn === undefined && current ? current.startOn : processDate(input.startOn);
  const dueOn = input.dueOn === undefined && current ? current.dueOn : processDate(input.dueOn);
  if (dueOn <= startOn) throw new BadRequestException('목표일은 시작일보다 뒤여야 합니다');

  return {
    title,
    memo: memo?.trim() || null,
    status,
    startOn,
    dueOn,
    // 완료한 프로젝트를 고쳐도 처음 완료한 날을 지킨다
    doneOn: status !== 'DONE' ? null : current?.status === 'DONE' ? current.doneOn : processToday(),
    ...processMeasureInput(body, parentId, current),
  };
};

@Controller('goals')
@UseGuards(LoginGuard)
export class GoalsController {
  constructor(private readonly prisma: PrismaService) {}

  /** 상위 프로젝트로 고른 것이 규칙에 맞는지 확인한다. 보내지 않으면 undefined라서 전의 연결이 그대로 남는다 */
  private async processParentId(body: unknown, userId: string, id?: string) {
    const { parentId } = (body ?? {}) as { parentId?: unknown };
    if (parentId === undefined || parentId === null) return parentId;
    const parent =
      typeof parentId === 'string' && UUID.test(parentId)
        ? await this.prisma.goal.findUnique({ where: { id: parentId, userId } })
        : null;
    if (!parent) throw new BadRequestException('상위 프로젝트가 없습니다');
    if (parent.id === id) throw new BadRequestException('자기 자신을 상위 프로젝트로 고를 수 없습니다');
    if (parent.parentId) throw new BadRequestException('하위 프로젝트 아래에는 하위 프로젝트를 둘 수 없습니다');
    if (id && (await this.prisma.goal.findFirst({ where: { parentId: id } })))
      throw new BadRequestException('하위 프로젝트가 있는 프로젝트는 다른 프로젝트의 하위가 될 수 없습니다');
    return parent.id;
  }

  /** 하위 프로젝트의 진행률과 활동이 상위에 들어가므로, 상위를 볼 때는 하위도 함께 넘긴다 */
  private async processGoals(goals: GoalWithRefs[], userId: string) {
    const where = { userId, goalId: { in: goals.map(({ id }) => id) } };
    const today = processToday();
    const [tasks, activities, careerLogs, logs, logsBefore, milestones, studies, bodyLogs] = await Promise.all([
      // 반복 할 일은 끝낼 때마다 다음 것이 생겨 100%가 될 수 없으므로 진행률에서 뺀다
      this.prisma.task.groupBy({ by: ['goalId'], where: { ...where, repeatRule: null }, _count: { _all: true, doneAt: true } }),
      this.prisma.activityEvent.groupBy({ by: ['goalId'], where, _max: { date: true } }),
      this.prisma.careerLog.groupBy({ by: ['workId'], where: { workId: where.goalId }, _max: { date: true } }),
      // 프로젝트마다 가장 최근 기록 하나
      this.prisma.goalLog.findMany({
        where: { goalId: where.goalId },
        orderBy: { date: 'desc' },
        distinct: ['goalId'],
      }),
      // 오늘 할 분량은 어제까지의 기록으로 센다
      this.prisma.goalLog.findMany({
        where: { goalId: where.goalId, date: { lt: today } },
        orderBy: { date: 'desc' },
        distinct: ['goalId'],
      }),
      this.prisma.milestone.findMany({
        where: { goalId: where.goalId },
        orderBy: [{ dueOn: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.study.findMany({ where, include: { logs: true } }),
      goals.some(({ measure }) => processIsBodyMeasure(measure))
        ? this.prisma.bodyLog.findMany({ where: { userId }, orderBy: { date: 'desc' } }).then((logs) => logs.map(processFillFat))
        : [],
    ]);
    const results = goals.map((goal) => {
      const count = tasks.find(({ goalId }) => goalId === goal.id)?._count;
      const { measure, startValue, targetValue } = goal;
      const metric = processIsBodyMeasure(measure) ? BODY_METRICS[measure] : null;
      const bodyLog = metric && bodyLogs.find((log) => log[metric.field] !== null);
      const currentValue =
        (metric ? bodyLog?.[metric.field] : logs.find(({ goalId }) => goalId === goal.id)?.value) ?? startValue;
      const goalStudies = studies
        .filter(({ goalId }) => goalId === goal.id)
        .map(({ status, total, logs }) => ({ status, percent: processStudyProgress(total, logs).percent }));
      const lastActivityOn =
        [
          activities.find(({ goalId }) => goalId === goal.id)?._max.date,
          // 회사에서 한 일은 활동 기록에 넣지 않으므로 따로 본다
          careerLogs.find(({ workId }) => workId === goal.id)?._max.date,
          // 몸 기록은 여러 프로젝트가 함께 쓰므로 활동 기록에 프로젝트가 적혀 있지 않다
          bodyLog?.date,
        ]
          .filter((date) => !!date)
          .sort((a, b) => a.getTime() - b.getTime())
          .at(-1) ?? null;
      const processRatio = () => {
        if (measure === 'TASKS') return count ? count.doneAt / count._all : null;
        if (measure === 'SUBGOALS') return null;
        if (measure === 'STUDIES') return processStudyRatio(goalStudies);
        return (currentValue! - startValue!) / (targetValue! - startValue!);
      };
      const result = {
        id: goal.id,
        title: goal.title,
        parent: goal.parent && {
          ...goal.parent,
          startOn: goal.parent.startOn.toISOString().slice(0, 10),
          dueOn: goal.parent.dueOn.toISOString().slice(0, 10),
        },
        /** 이은 경력. 회사 일이 아니면 비어 있다 */
        career: goal.careerWork?.career ?? null,
        memo: goal.memo,
        status: goal.status,
        startOn: goal.startOn.toISOString().slice(0, 10),
        dueOn: goal.dueOn.toISOString().slice(0, 10),
        doneOn: goal.doneOn?.toISOString().slice(0, 10) ?? null,
        taskCount: count?._all ?? 0,
        doneCount: count?.doneAt ?? 0,
        /** 그만둔 공부는 세지 않는다 */
        studyCount: goalStudies.filter(({ status }) => status !== 'DROPPED').length,
        doneStudyCount: goalStudies.filter(({ status }) => status === 'DONE').length,
        milestones: milestones
          .filter(({ goalId }) => goalId === goal.id)
          .map(({ id, title, dueOn }) => ({ id, title, dueOn: dueOn.toISOString().slice(0, 10) })),
        measure,
        unit: metric?.unit ?? goal.unit,
        startValue,
        targetValue,
        bodyPurpose: goal.bodyPurpose,
        currentValue: startValue === null ? null : currentValue,
        /** 목표일까지 days일마다 할 분량. 숫자로 재는 프로젝트에만 있다 */
        quota:
          measure === 'NUMBER'
            ? processNumberQuota(goal, logsBefore.find(({ goalId }) => goalId === goal.id)?.value ?? startValue!, currentValue!, today)
            : null,
        ...processProgress(goal, processRatio(), lastActivityOn, today),
      };
      return { goal, result, lastActivityOn };
    });
    return results.map(({ goal, result, lastActivityOn }) => {
      const children = results.filter((item) => item.goal.parentId === goal.id);
      if (!children.length) return result;
      const latestOn =
        [lastActivityOn, ...children.map((child) => child.lastActivityOn)]
          .filter((date) => date !== null)
          .sort((a, b) => a.getTime() - b.getTime())
          .at(-1) ?? null;
      const ratio =
        goal.measure === 'SUBGOALS'
          ? processSubgoalRatio(children.map(({ goal: { status }, result: { percent } }) => ({ status, percent })))
          : result.percent === null
            ? null
            : result.percent / 100;
      return { ...result, ...processProgress(goal, ratio, latestOn, today) };
    });
  }

  @Get()
  async getGoals(@Req() req: LoginRequest) {
    const userId = req.user.id;
    const goals = await this.prisma.goal.findMany({ where: { userId }, include: GOAL_INCLUDE, orderBy: GOAL_ORDER });
    return this.processGoals(goals, userId);
  }

  @Get(':id')
  async getGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    const goals = await this.prisma.goal.findMany({
      where: { userId, OR: [{ id }, { parentId: id }] },
      include: GOAL_INCLUDE,
      orderBy: GOAL_ORDER,
    });
    if (!goals.some((goal) => goal.id === id)) throw new NotFoundException('프로젝트가 없습니다');
    const [results, tasks, logs] = await Promise.all([
      this.processGoals(goals, userId),
      this.prisma.task.findMany({ where: { userId, goalId: id }, include: TASK_INCLUDE, orderBy: TASK_ORDER }),
      this.prisma.goalLog.findMany({ where: { goalId: id }, orderBy: { date: 'desc' } }),
    ]);
    return {
      ...results.find((goal) => goal.id === id)!,
      children: results.filter((goal) => goal.id !== id),
      tasks: tasks.map(processTask),
      logs: logs.map(processLog),
    };
  }

  @Post()
  async createGoal(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const parentId = await this.processParentId(body, userId);
    const { id } = await this.prisma.goal.create({ data: { ...processGoalInput(body, parentId), parentId, userId } });
    return { id };
  }

  @Patch(':id')
  @HttpCode(204)
  async updateGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const goal = await this.prisma.goal.findUnique({ where });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    const parentId = await this.processParentId(body, req.user.id, id);
    const data = processGoalInput(body, parentId === undefined ? goal.parentId : parentId, goal);
    await this.prisma.goal.update({ where, data: { ...data, parentId } });
  }

  // 할 일과 하위 프로젝트는 연결만 풀리고, 이미 한 일의 기록은 남는다
  @Delete(':id')
  @HttpCode(204)
  async deleteGoal(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.goal.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('프로젝트가 없습니다');
  }

  @Post(':id/milestones')
  async createMilestone(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const goal = await this.prisma.goal.findUnique({ where: { id, userId: req.user.id } });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    const milestone = await this.prisma.milestone.create({ data: { ...processMilestoneInput(body, goal), goalId: id } });
    return { id: milestone.id };
  }

  @Patch(':id/milestones/:milestoneId')
  @HttpCode(204)
  async updateMilestone(
    @Req() req: LoginRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Body() body: unknown,
  ) {
    const where = { id: milestoneId, goal: { id, userId: req.user.id } };
    const milestone = await this.prisma.milestone.findUnique({ where, include: { goal: true } });
    if (!milestone) throw new NotFoundException('중간 목표가 없습니다');
    await this.prisma.milestone.update({ where, data: processMilestoneInput(body, milestone.goal, milestone) });
  }

  // 묶여 있던 할 일은 프로젝트에 그대로 남는다
  @Delete(':id/milestones/:milestoneId')
  @HttpCode(204)
  async deleteMilestone(
    @Req() req: LoginRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
  ) {
    const { count } = await this.prisma.milestone.deleteMany({
      where: { id: milestoneId, goal: { id, userId: req.user.id } },
    });
    if (count === 0) throw new NotFoundException('중간 목표가 없습니다');
  }

  // 같은 날 다시 기록하면 그날의 값을 바꾼다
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
    if (date > processToday()) throw new BadRequestException('아직 오지 않은 날에는 기록할 수 없습니다');
    const value = processValue((body as { value?: unknown } | undefined)?.value);
    const goal = await this.prisma.goal.findUnique({ where: { id, userId } });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    if (goal.measure !== 'NUMBER') throw new BadRequestException('숫자로 재는 프로젝트가 아닙니다');

    await this.prisma.$transaction(async (tx) => {
      const log = await tx.goalLog.upsert({
        where: { goalId_date: { goalId: id, date } },
        create: { goalId: id, date, value },
        update: { value },
      });
      await tx.activityEvent.upsert({
        where: { type_refId: { type: 'GOAL_LOG', refId: log.id } },
        create: { userId, type: 'GOAL_LOG', date, refId: log.id, goalId: id },
        update: {},
      });
    });
  }

  @Delete(':id/logs/:date')
  @HttpCode(204)
  async deleteLog(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Param('date') dateText: string) {
    const userId = req.user.id;
    const log = await this.prisma.goalLog.findFirst({ where: { goalId: id, date: processDate(dateText), goal: { userId } } });
    if (!log) throw new NotFoundException('기록이 없습니다');
    await this.prisma.$transaction([
      this.prisma.goalLog.deleteMany({ where: { id: log.id } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'GOAL_LOG', refId: log.id } }),
    ]);
  }
}
