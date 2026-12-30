import {
  BadRequestException,
  Body,
  ConflictException,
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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { processClientId, processClientTime, UUID } from '../client-id.js';
import { GOAL_SELECT } from '../goals/goal-id.js';
import { type Milestone, Prisma, type Tag, type Task } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processNextDate, processNowTime, processToday, SEOUL_OFFSET, TIME } from './task-date.js';

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_TAG_COUNT = 10;
const MAX_CHECKLIST_COUNT = 30;
const MAX_CHECKLIST_TITLE_LENGTH = 100;
const MAX_ORDER_COUNT = 500;
const DONE_LIMIT = 30;
// 제목에서 #으로 고르므로 빈칸과 #은 태그에 넣을 수 없다
export const TAG_NAME = /^[^\s#]{1,30}$/;
// WEEKLY:1,3은 매주 월요일과 수요일, WEEKLY/2:1,3은 2주마다 월요일과 수요일이다
const REPEAT_RULES = [
  /^DAILY(\/([2-9]|[1-9]\d))?$/,
  /^WEEKLY(\/([2-9]|[1-9]\d))?:[1-7](,[1-7])*$/,
  /^MONTHLY(\/([2-9]|[1-9]\d))?:([1-9]|[12]\d|3[01])$/,
  /^YEARLY(\/([2-9]|[1-9]\d))?:([1-9]|1[0-2])-([1-9]|[12]\d|3[01])$/,
];

// 할 일과 함께 불러올 것
export const TASK_INCLUDE = { tags: true, goal: { select: GOAL_SELECT }, milestone: true } as const;
// 중요도끼리 묶고, 그 안에서는 끌어서 정한 순서
/** 순서를 바꿀 때 보낸 id 목록 */
export const processOrderIds = (body: unknown) => {
  const { ids } = (body ?? {}) as { ids?: unknown };
  if (
    !Array.isArray(ids) ||
    ids.length > MAX_ORDER_COUNT ||
    !ids.every((id): id is string => typeof id === 'string' && UUID.test(id))
  ) {
    throw new BadRequestException('순서가 올바르지 않습니다');
  }
  return ids;
};

export const TASK_ORDER = [
  { priority: { sort: 'asc', nulls: 'last' } },
  { sortOrder: { sort: 'asc', nulls: 'last' } },
  { createdAt: 'asc' },
] satisfies Prisma.TaskOrderByWithRelationInput[];

export const processTask = ({
  id,
  title,
  description,
  checklist,
  priority,
  tags,
  goal,
  milestone,
  date,
  time,
  postponeCount,
  repeatRule,
  doneAt,
}: Task & { tags: Tag[]; goal: Prisma.GoalGetPayload<{ select: typeof GOAL_SELECT }> | null; milestone: Milestone | null }) => ({
  id,
  title,
  description,
  checklist,
  priority,
  tags: tags.map(({ name }) => name),
  goal,
  milestone: milestone && { id: milestone.id, title: milestone.title },
  date: date && date.toISOString().slice(0, 10),
  time,
  postponeCount,
  repeatRule,
  doneAt,
});

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processTaskInput = (
  body: unknown,
  current: Pick<Task, 'title' | 'description' | 'priority' | 'date' | 'time' | 'repeatRule'>,
) => {
  const input = (body ?? {}) as {
    title?: unknown;
    description?: unknown;
    priority?: unknown;
    date?: unknown;
    time?: unknown;
    repeatRule?: unknown;
  };

  const title = input.title === undefined ? current.title : input.title;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`제목은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }

  const description = input.description === undefined ? current.description : input.description;
  if (description !== null && (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH)) {
    throw new BadRequestException(`설명은 ${MAX_DESCRIPTION_LENGTH}자까지 쓸 수 있습니다`);
  }

  const priority = input.priority === undefined ? current.priority : input.priority;
  if (priority !== null && (typeof priority !== 'number' || ![1, 2, 3, 4].includes(priority))) {
    throw new BadRequestException('중요도는 1부터 4까지입니다');
  }

  const date = input.date === undefined ? current.date : input.date === null ? null : processDate(input.date);

  const time = input.time === undefined ? current.time : input.time;
  if (time !== null && (typeof time !== 'string' || !TIME.test(time))) {
    throw new BadRequestException('시각은 21:05처럼 써야 합니다');
  }

  const repeatRule = input.repeatRule === undefined ? current.repeatRule : input.repeatRule;
  if (repeatRule !== null && (typeof repeatRule !== 'string' || !REPEAT_RULES.some((rule) => rule.test(repeatRule)))) {
    throw new BadRequestException('반복 규칙이 올바르지 않습니다');
  }
  if (repeatRule && !date) throw new BadRequestException('반복하려면 날짜가 필요합니다');

  // 날짜를 지우면 시각도 뜻이 없다
  return { title: title.trim(), description: description?.trim() || null, priority, date, time: date && time, repeatRule };
};

// 이미 지난 시각으로 저장하면 바로 알리지 않는다
const processIsReminded = ({ date, time }: Pick<Task, 'date' | 'time'>) =>
  date?.getTime() === processToday().getTime() && !!time && time <= processNowTime();

// 요청에 없으면 그대로 둔다
const processChecklistInput = (body: unknown) => {
  const { checklist } = (body ?? {}) as { checklist?: unknown };
  if (checklist === undefined) return undefined;
  if (!Array.isArray(checklist) || checklist.length > MAX_CHECKLIST_COUNT) {
    throw new BadRequestException(`체크리스트는 ${MAX_CHECKLIST_COUNT}개까지 쓸 수 있습니다`);
  }
  return checklist.map((item: unknown) => {
    const { title, isDone } = (item ?? {}) as { title?: unknown; isDone?: unknown };
    if (typeof title !== 'string' || !title.trim() || title.length > MAX_CHECKLIST_TITLE_LENGTH || typeof isDone !== 'boolean') {
      throw new BadRequestException(`체크리스트는 하나에 1자부터 ${MAX_CHECKLIST_TITLE_LENGTH}자까지 쓸 수 있습니다`);
    }
    return { title: title.trim(), isDone };
  });
};

// 처음 쓰는 태그는 만들고, 있는 태그는 연결한다
const processTagInput = (body: unknown, userId: string) => {
  const { tags } = (body ?? {}) as { tags?: unknown };
  if (tags === undefined) return undefined;
  if (!Array.isArray(tags) || tags.length > MAX_TAG_COUNT) {
    throw new BadRequestException(`태그는 ${MAX_TAG_COUNT}개까지 붙일 수 있습니다`);
  }
  return tags.map((name: unknown) => {
    if (typeof name !== 'string' || !TAG_NAME.test(name)) {
      throw new BadRequestException('태그는 빈칸과 # 없이 30자까지 쓸 수 있습니다');
    }
    return { where: { userId_name: { userId, name } }, create: { userId, name } };
  });
};

@Controller('tasks')
@UseGuards(LoginGuard)
export class TasksController {
  constructor(private readonly prisma: PrismaService) {}

  // 요청에 없는 값은 그대로 두되, 프로젝트가 바뀌면 전 프로젝트의 중간 목표는 뗀다
  private async processGoalInput(body: unknown, userId: string, current: Pick<Task, 'goalId' | 'milestoneId'>) {
    const input = (body ?? {}) as { goalId?: unknown; milestoneId?: unknown };
    const goalId = input.goalId === undefined ? current.goalId : input.goalId;
    if (goalId === null) {
      if (input.milestoneId) throw new BadRequestException('중간 목표가 없습니다');
      return { goalId, milestoneId: null };
    }
    const goal =
      typeof goalId === 'string' && UUID.test(goalId)
        ? await this.prisma.goal.findUnique({ where: { id: goalId, userId }, include: { milestones: true } })
        : null;
    if (!goal) throw new BadRequestException('프로젝트가 없습니다');

    const kept = goal.id === current.goalId ? current.milestoneId : null;
    const milestoneId = input.milestoneId === undefined ? kept : input.milestoneId;
    if (milestoneId === null) return { goalId: goal.id, milestoneId };
    const milestone = goal.milestones.find(({ id }) => id === milestoneId);
    if (!milestone) throw new BadRequestException('중간 목표가 없습니다');
    return { goalId: goal.id, milestoneId: milestone.id };
  }

  // 끝내지 않은 할 일 전부와 오늘 끝낸 할 일
  @Get()
  async getTasks(@Req() req: LoginRequest) {
    const startOfToday = new Date(processToday().getTime() - SEOUL_OFFSET);
    const tasks = await this.prisma.task.findMany({
      where: { userId: req.user.id, OR: [{ doneAt: null }, { doneAt: { gte: startOfToday } }] },
      include: TASK_INCLUDE,
      orderBy: TASK_ORDER,
    });
    return tasks.map(processTask);
  }

  /** 끝낸 할 일. 최근에 끝낸 것부터 limit개와 모두 몇 개인지. tag가 있으면 그 태그를 붙인 것만 */
  @Get('done')
  async getDoneTasks(@Req() req: LoginRequest, @Query('limit') limit = String(DONE_LIMIT), @Query('tag') tag?: string) {
    if (!/^[1-9]\d{0,5}$/.test(limit)) throw new BadRequestException('불러올 수가 올바르지 않습니다');
    const where = { userId: req.user.id, doneAt: { not: null }, ...(tag && { tags: { some: { name: String(tag) } } }) };
    const [count, tasks] = await Promise.all([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        include: TASK_INCLUDE,
        orderBy: [{ doneAt: 'desc' }, { id: 'asc' }],
        take: Number(limit),
      }),
    ]);
    return { count, tasks: tasks.map(processTask) };
  }

  @Post()
  async createTask(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const input = processTaskInput(body, {
      title: '',
      description: null,
      priority: null,
      date: null,
      time: null,
      repeatRule: null,
    });
    const id = processClientId(body);
    const goalInput = await this.processGoalInput(body, userId, { goalId: null, milestoneId: null });
    const tags = { connectOrCreate: processTagInput(body, userId) };
    const task = await this.prisma.task
      .create({
        data: {
          ...input,
          ...goalInput,
          isReminded: processIsReminded(input),
          checklist: processChecklistInput(body),
          id,
          userId,
          tags,
        },
        include: TASK_INCLUDE,
      })
      .catch(async (error: unknown) => {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
        // 같은 할 일을 다시 보냈으면 먼저 저장된 것이 있다
        const saved = id && (await this.prisma.task.findUnique({ where: { id, userId }, include: TASK_INCLUDE }));
        if (!saved) throw new ConflictException('이미 쓰고 있는 고유 번호입니다');
        return saved;
      });
    return processTask(task);
  }

  // 함께 묶여 있는 할 일을 보낸 순서대로 놓는다. 그사이 지워진 할 일은 건너뛴다
  @Put('order')
  @HttpCode(204)
  async sortTasks(@Req() req: LoginRequest, @Body() body: unknown) {
    const ids = processOrderIds(body);
    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.task.updateMany({ where: { id, userId: req.user.id }, data: { sortOrder: index } })),
    );
  }

  @Patch(':id')
  async updateTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const where = { id, userId: req.user.id };
    const task = await this.prisma.task.findUnique({ where });
    if (!task) throw new NotFoundException('할 일이 없습니다');
    const input = processTaskInput(body, task);
    const tags = processTagInput(body, req.user.id);
    const checklist = processChecklistInput(body);
    const goalInput = await this.processGoalInput(body, req.user.id, task);
    const isDateMoved = input.date?.getTime() !== task.date?.getTime();
    // 미리 계획을 바꾼 것은 미룬 것으로 세지 않는다
    const isPostponed = !!task.date && !!input.date && task.date <= processToday() && input.date > task.date;
    const isMoved = input.priority !== task.priority || isDateMoved;
    const [updated] = await this.prisma.$transaction([
      this.prisma.task.update({
        where,
        // 다른 묶음으로 옮기면 그곳의 맨 뒤로 간다
        data: {
          ...input,
          ...goalInput,
          checklist,
          sortOrder: isMoved ? null : task.sortOrder,
          isEdited: true,
          postponeCount: isPostponed ? { increment: 1 } : undefined,
          isReminded: isDateMoved || input.time !== task.time ? processIsReminded(input) : task.isReminded,
          tags: tags && { set: [], connectOrCreate: tags },
        },
        include: TASK_INCLUDE,
      }),
      // 이미 끝낸 할 일이면 기록도 새 프로젝트로 옮긴다
      this.prisma.activityEvent.updateMany({
        where: { userId: req.user.id, type: 'TASK', refId: id },
        data: { goalId: goalInput.goalId },
      }),
    ]);
    return processTask(updated);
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
  async completeTask(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const doneAt = processClientTime((body as { doneAt?: unknown } | undefined)?.doneAt);
    await this.prisma.$transaction(async (tx) => {
      // 두 번 눌러도 기록과 다음 할 일이 하나만 생기도록, 끝내지 않은 것만 바꾸고 바뀐 수를 본다
      const { count } = await tx.task.updateMany({ where: { id, userId, doneAt: null }, data: { doneAt } });
      const task = await tx.task.findUnique({ where: { id, userId }, include: { next: true, tags: true } });
      if (!task) throw new NotFoundException('할 일이 없습니다');
      if (count === 0) return;

      await tx.activityEvent.create({
        data: { userId, type: 'TASK', date: processToday(doneAt), refId: id, goalId: task.goalId },
      });
      if (task.repeatRule && task.date && !task.next) {
        await tx.task.create({
          data: {
            userId,
            title: task.title,
            description: task.description,
            checklist: (task.checklist as { title: string }[]).map(({ title }) => ({ title, isDone: false })),
            priority: task.priority,
            sortOrder: task.sortOrder,
            goalId: task.goalId,
            milestoneId: task.milestoneId,
            tags: { connect: task.tags.map((tag) => ({ id: tag.id })) },
            // 밀린 할 일을 끝냈을 때 다음 할 일까지 이미 지난 날짜가 되지 않게 한다
            date: processNextDate(task.repeatRule, task.date, processToday()),
            time: task.time,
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
