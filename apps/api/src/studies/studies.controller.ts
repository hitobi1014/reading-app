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
import { MAX_TOTAL } from '../books/books.controller.js';
import { processIsbn13, processYes24Url } from '../books/yes24.js';
import { processClientId } from '../client-id.js';
import { Prisma, type Study, type StudyLog, StudyStatus, StudyType } from '../generated/prisma/client.js';
import { GOAL_SELECT, processGoalId } from '../goals/goal-id.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { processOrderIds } from '../tasks/tasks.controller.js';
import { processProgress, processSchedule } from './study-progress.js';

const MAX_TITLE_LENGTH = 200;
const MAX_UNIT_LENGTH = 10;
const MAX_AUTHOR_LENGTH = 300;
const MAX_URL_LENGTH = 2000;
const MAX_MEMO_LENGTH = 1000;
const LOG_LIMIT = 30;

const processUrl = (value: unknown) => {
  if (value === null || value === '') return null;
  if (
    typeof value !== 'string' ||
    value.length > MAX_URL_LENGTH ||
    !URL.canParse(value) ||
    !['http:', 'https:'].includes(new URL(value).protocol)
  ) {
    throw new BadRequestException('링크는 http나 https로 시작하는 주소여야 합니다');
  }
  return value.trim();
};

const processDates = (status: StudyStatus, input: Record<string, unknown>, current?: Study) => {
  const today = processToday();
  const processInput = (value: unknown, saved: Date | null | undefined) =>
    value === undefined ? (saved ?? null) : value === null ? null : processDate(value);

  const savedStartOn = status === 'PLANNED' ? null : processInput(input.startOn, current?.startOn);
  const startOn = savedStartOn ?? (status === 'ACTIVE' ? today : null);
  const dueOn = processInput(input.dueOn, current?.dueOn);
  if (startOn && startOn > today) throw new BadRequestException('아직 오지 않은 날은 시작일로 고를 수 없습니다');
  // 목표일이 지난 예정 공부도 시작할 수 있게, 날짜를 고칠 때만 확인한다
  const isDateChanged = input.startOn !== undefined || input.dueOn !== undefined;
  if (isDateChanged && startOn && dueOn && dueOn < startOn) throw new BadRequestException('목표일은 시작일보다 빠를 수 없습니다');
  // 끝낸 공부를 고쳐도 처음 끝낸 날을 지킨다
  const doneOn =
    status !== 'DONE' ? null : (processInput(input.doneOn, current?.status === 'DONE' ? current.doneOn : null) ?? today);
  if (doneOn && (doneOn > today || (startOn && doneOn < startOn))) {
    throw new BadRequestException('끝낸 날은 시작일부터 오늘까지여야 합니다');
  }
  return { startOn, dueOn, doneOn };
};

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processStudyInput = (body: unknown, current?: Study) => {
  const input = (body ?? {}) as Record<string, unknown>;

  const title = input.title === undefined ? current?.title : input.title;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`제목은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }

  const type = Object.values(StudyType).find((item) => item === (input.type === undefined ? current?.type : input.type));
  if (!type) throw new BadRequestException('공부 종류가 올바르지 않습니다');
  const status = Object.values(StudyStatus).find(
    (item) => item === (input.status === undefined ? current?.status : input.status),
  );
  if (!status) throw new BadRequestException('상태가 올바르지 않습니다');

  const unit = input.unit === undefined ? current?.unit : input.unit;
  if (typeof unit !== 'string' || !unit.trim() || unit.length > MAX_UNIT_LENGTH) {
    throw new BadRequestException(`단위는 1자부터 ${MAX_UNIT_LENGTH}자까지 쓸 수 있습니다`);
  }

  const total = input.total === undefined ? (current?.total ?? null) : input.total;
  if (total !== null && (typeof total !== 'number' || !Number.isInteger(total) || total < 1 || total > MAX_TOTAL)) {
    throw new BadRequestException(`전체 분량은 1부터 ${MAX_TOTAL}까지의 숫자입니다`);
  }

  return {
    title: title.trim(),
    type,
    status,
    unit: unit.trim(),
    total,
    ...processDates(status, input, current),
    materialUrl: processUrl(input.materialUrl === undefined ? (current?.materialUrl ?? null) : input.materialUrl),
    noteUrl: processUrl(input.noteUrl === undefined ? (current?.noteUrl ?? null) : input.noteUrl),
  };
};

// 요청에 없는 값은 saved에 있던 값을 그대로 쓴다
const processLogInput = (body: unknown, { total }: Study, saved?: StudyLog) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const date = input.date === undefined && saved ? saved.date : processDate(input.date);
  if (date > processToday()) throw new BadRequestException('오늘이나 지난 날짜를 골라 주세요');

  const limit = total ?? MAX_TOTAL;
  const processValue = (value: unknown) => {
    if (value === null) return null;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > limit) {
      throw new BadRequestException(`진도는 1부터 ${limit}까지의 숫자입니다`);
    }
    return value;
  };
  const startValue = processValue(input.startValue === undefined ? (saved?.startValue ?? null) : input.startValue);
  const endValue = processValue(input.endValue === undefined ? (saved?.endValue ?? null) : input.endValue);
  if ((startValue === null) !== (endValue === null)) throw new BadRequestException('진도는 시작과 끝을 함께 써야 합니다');
  if (startValue !== null && endValue !== null && endValue < startValue) {
    throw new BadRequestException('진도의 끝은 시작보다 작을 수 없습니다');
  }

  const memoInput = input.memo === undefined ? (saved?.memo ?? null) : input.memo;
  if (memoInput !== null && (typeof memoInput !== 'string' || memoInput.length > MAX_MEMO_LENGTH)) {
    throw new BadRequestException(`메모는 ${MAX_MEMO_LENGTH}자까지 쓸 수 있습니다`);
  }
  const memo = memoInput?.trim() || null;
  const noteUrl = processUrl(input.noteUrl === undefined ? (saved?.noteUrl ?? null) : input.noteUrl);
  if (endValue === null && !memo && !noteUrl) throw new BadRequestException('진도, 메모, 링크 중 하나는 있어야 합니다');
  return { date, startValue, endValue, memo, noteUrl };
};

const STUDY_INCLUDE = {
  goal: { select: GOAL_SELECT },
  logs: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
} satisfies Prisma.StudyInclude;

const processStudy = ({
  userId: _userId,
  createdAt: _createdAt,
  goalId: _goalId,
  startOn,
  dueOn,
  doneOn,
  logs,
  ...study
}: Prisma.StudyGetPayload<{ include: typeof STUDY_INCLUDE }>) => ({
  ...study,
  ...processProgress(study.total, logs),
  ...processSchedule({ ...study, startOn, dueOn, logs }, processToday()),
  startOn: startOn && startOn.toISOString().slice(0, 10),
  dueOn: dueOn && dueOn.toISOString().slice(0, 10),
  doneOn: doneOn && doneOn.toISOString().slice(0, 10),
});

const processLog = ({ id, date, startValue, endValue, memo, noteUrl }: StudyLog) => ({
  id,
  date: date.toISOString().slice(0, 10),
  startValue,
  endValue,
  memo,
  noteUrl,
});

/** 끝낸 공부를 활동으로 남기고, 다시 공부하면 지운다 */
const processDoneEvent = async (tx: Prisma.TransactionClient, { id, userId, doneOn, goalId }: Study) => {
  if (!doneOn) return tx.activityEvent.deleteMany({ where: { userId, type: 'STUDY_DONE', refId: id } });
  return tx.activityEvent.upsert({
    where: { type_refId: { type: 'STUDY_DONE', refId: id } },
    create: { userId, type: 'STUDY_DONE', date: doneOn, refId: id, goalId },
    update: { date: doneOn, goalId },
  });
};

@Controller('studies')
@UseGuards(LoginGuard)
export class StudiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getStudies(@Req() req: LoginRequest) {
    const studies = await this.prisma.study.findMany({
      where: { userId: req.user.id },
      include: STUDY_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return studies.map(processStudy);
  }

  /** 모든 공부의 기록. 최근 날짜부터 limit개와 모두 몇 개인지 */
  @Get('logs')
  async getLogs(@Req() req: LoginRequest, @Query('limit') limit = String(LOG_LIMIT)) {
    if (!/^[1-9]\d{0,5}$/.test(limit)) throw new BadRequestException('불러올 수가 올바르지 않습니다');
    const where = { userId: req.user.id };
    const [count, logs] = await Promise.all([
      this.prisma.studyLog.count({ where }),
      this.prisma.studyLog.findMany({
        where,
        include: { study: { select: { id: true, title: true, unit: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        take: Number(limit),
      }),
    ]);
    return { count, logs: logs.map(({ study, ...log }) => ({ ...processLog(log), study })) };
  }

  @Get(':id')
  async getStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const study = await this.prisma.study.findUnique({ where: { id, userId: req.user.id }, include: STUDY_INCLUDE });
    if (!study) throw new NotFoundException('공부가 없습니다');
    return {
      ...processStudy(study),
      logs: study.logs.map(processLog),
    };
  }

  @Post()
  async createStudy(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const input = (body ?? {}) as Record<string, unknown>;
    const { id } = await this.prisma.study.create({
      data: {
        ...processStudyInput(body),
        goalId: await processGoalId(this.prisma, body, userId),
        userId,
        // YES24에서 받은 값이라 사람이 고칠 수 없으므로, 맞지 않으면 거절하지 않고 비운다
        author: typeof input.author === 'string' ? input.author.trim().slice(0, MAX_AUTHOR_LENGTH) || null : null,
        isbn13: typeof input.isbn13 === 'string' ? processIsbn13(input.isbn13) : null,
        coverUrl: processYes24Url(input.coverUrl),
      },
    });
    return { id };
  }

  // 예정인 공부의 순서. 다시 예정으로 되돌리면 제자리로 가도록 상태가 바뀌어도 지우지 않는다
  @Put('order')
  @HttpCode(204)
  async sortStudies(@Req() req: LoginRequest, @Body() body: unknown) {
    await this.prisma.$transaction(
      processOrderIds(body).map((id, index) =>
        this.prisma.study.updateMany({ where: { id, userId: req.user.id }, data: { sortOrder: index } }),
      ),
    );
  }

  @Patch(':id')
  @HttpCode(204)
  async updateStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const where = { id, userId };
    const study = await this.prisma.study.findUnique({ where });
    if (!study) throw new NotFoundException('공부가 없습니다');
    const data = processStudyInput(body, study);
    const goalId = await processGoalId(this.prisma, body, userId);
    const { _max: last } = await this.prisma.studyLog.aggregate({ where: { studyId: id, userId }, _max: { endValue: true } });
    if (data.total !== null && last.endValue !== null && data.total < last.endValue) {
      throw new BadRequestException(`이미 ${last.endValue}까지 기록해서 전체 분량을 그보다 작게 바꿀 수 없습니다`);
    }
    await this.prisma.$transaction(async (tx) => {
      const { logs, ...saved } = await tx.study.update({
        where,
        data: { ...data, goalId },
        include: { logs: { select: { id: true } } },
      });
      await processDoneEvent(tx, saved);
      if (saved.goalId === study.goalId) return;
      await tx.activityEvent.updateMany({
        where: { userId, type: 'STUDY', refId: { in: logs.map((log) => log.id) } },
        data: { goalId: saved.goalId },
      });
    });
  }

  // 공부 기록도 함께 지워진다
  @Delete(':id')
  @HttpCode(204)
  async deleteStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const logs = await tx.studyLog.findMany({ where: { studyId: id, userId }, select: { id: true } });
      await tx.activityEvent.deleteMany({ where: { userId, type: { in: ['STUDY', 'STUDY_DONE'] }, refId: { in: [id, ...logs.map((log) => log.id)] } } });
      const { count } = await tx.study.deleteMany({ where: { id, userId } });
      if (count === 0) throw new NotFoundException('공부가 없습니다');
    });
  }

  @Post(':studyId/logs')
  async createLog(@Req() req: LoginRequest, @Param('studyId', ParseUUIDPipe) studyId: string, @Body() body: unknown) {
    const userId = req.user.id;
    const study = await this.prisma.study.findUnique({ where: { id: studyId, userId } });
    if (!study) throw new NotFoundException('공부가 없습니다');
    const clientId = processClientId(body);
    const processIsSaved = async () =>
      !!clientId && !!(await this.prisma.studyLog.findUnique({ where: { id: clientId, studyId, userId } }));
    if (await processIsSaved()) return { id: clientId };
    const data = processLogInput(body, study);

    // 기록하면서 잠시 중단, 그만두기, 끝내기로 함께 바꿀 수 있다
    const { status } = (body ?? {}) as { status?: unknown };
    const picked = (['PAUSED', 'DROPPED', 'DONE'] as const).find((item) => item === status);
    if (status !== undefined && !picked) throw new BadRequestException('상태가 올바르지 않습니다');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const { id } = await tx.studyLog.create({ data: { id: clientId, userId, studyId, ...data } });
        await tx.activityEvent.create({ data: { userId, type: 'STUDY', date: data.date, refId: id, goalId: study.goalId } });
        // 예정이던 공부는 공부 중이 되고, 시작일보다 앞선 기록이면 시작일을 당긴다
        const isPlanned = study.status === 'PLANNED';
        const saved = await tx.study.update({
          where: { id: studyId, userId },
          data: {
            status: picked ?? (isPlanned ? 'ACTIVE' : study.status),
            ...((isPlanned || (study.startOn && study.startOn > data.date)) && { startOn: data.date }),
            ...(picked && { doneOn: picked === 'DONE' ? data.date : null }),
          },
        });
        if (picked) await processDoneEvent(tx, saved);
        return { id };
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      // 같은 기록이 동시에 두 번 왔으면 먼저 저장된 것이 있다
      if (await processIsSaved()) return { id: clientId };
      throw new ConflictException('이미 쓰고 있는 기록 번호입니다');
    }
  }

  @Patch(':studyId/logs/:id')
  @HttpCode(204)
  async updateLog(
    @Req() req: LoginRequest,
    @Param('studyId', ParseUUIDPipe) studyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const userId = req.user.id;
    const where = { id, studyId, userId };
    const log = await this.prisma.studyLog.findUnique({ where, include: { study: true } });
    if (!log) throw new NotFoundException('기록이 없습니다');
    const data = processLogInput(body, log.study, log);
    await this.prisma.$transaction(async (tx) => {
      await tx.studyLog.update({ where, data });
      await tx.activityEvent.updateMany({ where: { userId, type: 'STUDY', refId: id }, data: { date: data.date } });
      if (log.study.startOn && log.study.startOn > data.date) {
        await tx.study.update({ where: { id: studyId, userId }, data: { startOn: data.date } });
      }
    });
  }

  @Delete(':studyId/logs/:id')
  @HttpCode(204)
  async deleteLog(
    @Req() req: LoginRequest,
    @Param('studyId', ParseUUIDPipe) studyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.studyLog.deleteMany({ where: { id, studyId, userId } });
      if (count === 0) throw new NotFoundException('기록이 없습니다');
      await tx.activityEvent.deleteMany({ where: { userId, type: 'STUDY', refId: id } });
    });
  }
}
