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
import { MAX_TOTAL } from '../books/books.controller.js';
import { processIsbn13, processYes24Url } from '../books/yes24.js';
import { type Prisma, type Study, StudyStatus, StudyType } from '../generated/prisma/client.js';
import { processGoalId } from '../goals/goal-id.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';

const MAX_TITLE_LENGTH = 200;
const MAX_UNIT_LENGTH = 10;
const MAX_AUTHOR_LENGTH = 300;
const MAX_URL_LENGTH = 2000;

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
  if (startOn && dueOn && dueOn < startOn) throw new BadRequestException('목표일은 시작일보다 빠를 수 없습니다');
  // 끝낸 공부를 고쳐도 처음 끝낸 날을 지킨다
  const doneOn = status !== 'DONE' ? null : current?.status === 'DONE' ? current.doneOn : today;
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

const GOAL_INCLUDE = { goal: { select: { id: true, title: true } } } satisfies Prisma.StudyInclude;

const processStudy = ({
  userId: _userId,
  createdAt: _createdAt,
  goalId: _goalId,
  startOn,
  dueOn,
  doneOn,
  ...study
}: Prisma.StudyGetPayload<{ include: typeof GOAL_INCLUDE }>) => ({
  ...study,
  startOn: startOn && startOn.toISOString().slice(0, 10),
  dueOn: dueOn && dueOn.toISOString().slice(0, 10),
  doneOn: doneOn && doneOn.toISOString().slice(0, 10),
});

@Controller('studies')
@UseGuards(LoginGuard)
export class StudiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getStudies(@Req() req: LoginRequest) {
    const studies = await this.prisma.study.findMany({
      where: { userId: req.user.id },
      include: GOAL_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return studies.map(processStudy);
  }

  @Get(':id')
  async getStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const study = await this.prisma.study.findUnique({ where: { id, userId: req.user.id }, include: GOAL_INCLUDE });
    if (!study) throw new NotFoundException('공부가 없습니다');
    return processStudy(study);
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

  @Patch(':id')
  @HttpCode(204)
  async updateStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const where = { id, userId };
    const study = await this.prisma.study.findUnique({ where });
    if (!study) throw new NotFoundException('공부가 없습니다');
    await this.prisma.study.update({
      where,
      data: { ...processStudyInput(body, study), goalId: await processGoalId(this.prisma, body, userId) },
    });
  }

  // 공부 기록도 함께 지워진다
  @Delete(':id')
  @HttpCode(204)
  async deleteStudy(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.study.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('공부가 없습니다');
  }
}
