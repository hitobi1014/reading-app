import {
  BadGatewayException,
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { type Book, type BookFormat, BookGenre, BookStatus, Prisma, type ProgressUnit } from '../generated/prisma/client.js';
import { processGoalId } from '../goals/goal-id.js';
import { processReadingDay } from '../habits/reading-habit.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday, SEOUL_OFFSET } from '../tasks/task-date.js';
import { processOrderIds } from '../tasks/tasks.controller.js';
import { processIsbn13, processIsSearchType, type SearchType, processYes24Search, processYes24Url } from './yes24.js';

const MAX_TITLE_LENGTH = 300;
const MAX_NAME_LENGTH = 300;
const MAX_SHORT_REVIEW_LENGTH = 100;
const MAX_LONG_REVIEW_LENGTH = 10_000;
const MAX_QUERY_LENGTH = 100;
export const MAX_TOTAL = 100_000;

/** 책 종류마다 고를 수 있는 기록 단위 */
const FORMAT_UNITS: Record<BookFormat, ProgressUnit[]> = {
  PAPER: ['PAGE'],
  EBOOK: ['PERCENT', 'PAGE'],
  AUDIOBOOK: ['MINUTE'],
  WEB_NOVEL: ['EPISODE'],
};

const processIsFormat = (value: unknown): value is BookFormat => typeof value === 'string' && Object.hasOwn(FORMAT_UNITS, value);

export const processIsStatus = (value: unknown): value is BookStatus =>
  Object.values(BookStatus).some((status) => status === value);

const processName = (value: unknown) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > MAX_NAME_LENGTH) {
    throw new BadRequestException(`저자와 출판사는 ${MAX_NAME_LENGTH}자까지 쓸 수 있습니다`);
  }
  return value.trim() || null;
};

const processGenre = (value: unknown) => {
  if (value === null) return null;
  const genre = Object.values(BookGenre).find((item) => item === value);
  if (!genre) throw new BadRequestException('장르가 올바르지 않습니다');
  return genre;
};

const processRating = (value: unknown) => {
  if (value === null) return null;
  if (typeof value !== 'number' || value < 1 || value > 5 || !Number.isInteger(value * 2)) {
    throw new BadRequestException('별점은 1점부터 5점까지 0.5점 단위입니다');
  }
  return value;
};

const processReview = (value: unknown, maxLength: number) => {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new BadRequestException(`후기는 ${maxLength}자까지 쓸 수 있습니다`);
  }
  return value.trim() || null;
};

const processStartedTime = (startedOn: Date | null, input: { startedOn?: unknown; startedTime?: unknown }, current?: Book) => {
  if (!startedOn) return null;
  if (input.startedTime === undefined) {
    if (current?.startedOn?.getTime() === startedOn.getTime()) return current.startedTime;
    // 날짜 없이 읽기 시작하면 지금 시작한 것이고, 날짜만 골랐으면 시각은 알 수 없다
    return input.startedOn === undefined ? new Date(Date.now() + SEOUL_OFFSET).toISOString().slice(11, 16) : null;
  }
  if (input.startedTime === null) return null;
  if (typeof input.startedTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startedTime)) {
    throw new BadRequestException('시작한 시각은 23:54처럼 써야 합니다');
  }
  return input.startedTime;
};

// 상태를 바꾸면 날짜를 자동으로 채우고, 날짜를 함께 보내면 그 날짜를 쓴다
const processDates = (
  status: BookStatus,
  input: { startedOn?: unknown; startedTime?: unknown; finishedOn?: unknown },
  current?: Book,
) => {
  const today = processToday();
  const processInput = (value: unknown, saved: Date | null | undefined) =>
    value === undefined ? (saved ?? null) : value === null ? null : processDate(value);

  if (status === 'PLANNED') return { startedOn: null, startedTime: null, finishedOn: null };
  const startedOn = processInput(input.startedOn, current?.startedOn) ?? (status === 'READING' ? today : null);
  const finishedOn = status === 'FINISHED' ? (processInput(input.finishedOn, current?.finishedOn) ?? today) : null;
  if ([startedOn, finishedOn].some((date) => date && date > today)) {
    throw new BadRequestException('아직 오지 않은 날은 고를 수 없습니다');
  }
  if (startedOn && finishedOn && finishedOn < startedOn) {
    throw new BadRequestException('다 읽은 날은 시작한 날보다 앞설 수 없습니다');
  }
  return { startedOn, startedTime: processStartedTime(startedOn, input, current), finishedOn };
};

// 요청에 없는 값은 current에 있던 값을 그대로 쓴다
const processBookInput = (body: unknown, current?: Book) => {
  const input = (body ?? {}) as Record<string, unknown>;

  const title = input.title === undefined ? current?.title : input.title;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`제목은 1자부터 ${MAX_TITLE_LENGTH}자까지 쓸 수 있습니다`);
  }

  const format = input.format === undefined ? current?.format : input.format;
  if (!processIsFormat(format)) throw new BadRequestException('책 종류가 올바르지 않습니다');
  const unit = input.progressUnit === undefined ? current?.progressUnit : input.progressUnit;
  const progressUnit = FORMAT_UNITS[format].find((item) => item === unit);
  if (!progressUnit) throw new BadRequestException('기록 단위가 책 종류와 맞지 않습니다');

  const total = input.total === undefined ? (current?.total ?? null) : input.total;
  if (total !== null && (typeof total !== 'number' || !Number.isInteger(total) || total < 1 || total > MAX_TOTAL)) {
    throw new BadRequestException(`전체 분량은 1부터 ${MAX_TOTAL}까지의 숫자입니다`);
  }

  const status = input.status === undefined ? current?.status : input.status;
  if (!processIsStatus(status)) throw new BadRequestException('상태가 올바르지 않습니다');

  return {
    title: title.trim(),
    author: input.author === undefined && current ? current.author : processName(input.author),
    publisher: input.publisher === undefined && current ? current.publisher : processName(input.publisher),
    genre: processGenre(input.genre === undefined ? (current?.genre ?? null) : input.genre),
    format,
    progressUnit,
    total,
    status,
    ...processDates(status, input, current),
    rating: processRating(input.rating === undefined ? (current?.rating ?? null) : input.rating),
    shortReview: processReview(
      input.shortReview === undefined ? (current?.shortReview ?? null) : input.shortReview,
      MAX_SHORT_REVIEW_LENGTH,
    ),
    longReview: processReview(
      input.longReview === undefined ? (current?.longReview ?? null) : input.longReview,
      MAX_LONG_REVIEW_LENGTH,
    ),
  };
};

const GOAL_INCLUDE = { goal: { select: { id: true, title: true } } } satisfies Prisma.BookInclude;

const processBook = ({
  userId: _userId,
  createdAt: _createdAt,
  goalId: _goalId,
  workId: _workId,
  startedOn,
  finishedOn,
  ...book
}: Prisma.BookGetPayload<{ include: typeof GOAL_INCLUDE }>) => ({
  ...book,
  startedOn: startedOn && startedOn.toISOString().slice(0, 10),
  finishedOn: finishedOn && finishedOn.toISOString().slice(0, 10),
});

@Controller('books')
@UseGuards(LoginGuard)
export class BooksController {
  private readonly logger = new Logger(BooksController.name);

  constructor(private readonly prisma: PrismaService) {}

  private async searchYes24(text: string, type: SearchType) {
    if (!process.env.YES24_API_KEY) {
      this.logger.error('YES24_API_KEY가 비어 있어 책을 검색할 수 없습니다');
      throw new ServiceUnavailableException('책 검색이 아직 설정되지 않았습니다');
    }
    return processYes24Search(text, type).catch((error: unknown) => {
      this.logger.error('YES24 검색 실패', error instanceof Error ? error.stack : error);
      throw new BadGatewayException('YES24에서 책을 찾지 못했습니다');
    });
  }

  @Get('search')
  async searchBooks(@Req() req: LoginRequest, @Query('q') q: unknown, @Query('type') type: unknown) {
    if (typeof q !== 'string' || !q.trim() || q.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(`검색어는 1자부터 ${MAX_QUERY_LENGTH}자까지 쓸 수 있습니다`);
    }
    if (!processIsSearchType(type)) throw new BadRequestException('검색할 종류가 올바르지 않습니다');
    const items = await this.searchYes24(q.trim(), type);
    const isbns = items.flatMap(({ isbn13 }) => isbn13 ?? []);
    const books = await this.prisma.book.findMany({
      where: { userId: req.user.id, isbn13: { in: isbns } },
      orderBy: { round: 'desc' },
    });
    return items.map((item) => ({
      ...item,
      /** 이미 서재에 있는 책이면 그 책. 다시 읽은 책이면 마지막 회차 */
      bookId: books.find(({ isbn13 }) => isbn13 === item.isbn13)?.id ?? null,
    }));
  }

  @Get()
  async getBooks(@Req() req: LoginRequest) {
    const where = { userId: req.user.id };
    const [books, logs] = await Promise.all([
      this.prisma.book.findMany({ where, include: GOAL_INCLUDE, orderBy: { createdAt: 'asc' } }),
      this.prisma.readingLog.groupBy({ by: ['bookId'], where, _max: { endValue: true, createdAt: true } }),
    ]);
    return books.map((book) => {
      const last = logs.find(({ bookId }) => bookId === book.id)?._max;
      return { ...processBook(book), position: last?.endValue ?? 0, lastLogAt: last?.createdAt ?? null };
    });
  }

  @Get('today-note')
  async findTodayNote(@Req() req: LoginRequest) {
    const userId = req.user.id;
    const today = processToday();
    // 보여 준 적 없는 메모를 오래된 것부터, 모두 보여 줬으면 보여 준 지 가장 오래된 것부터
    const notes = await this.prisma.note.findMany({
      where: { userId, date: { lt: today } },
      orderBy: [{ lastShownOn: { sort: 'asc', nulls: 'first' } }, { date: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, lastShownOn: true },
    });
    const picked = notes.find(({ lastShownOn }) => lastShownOn?.getTime() === today.getTime()) ?? notes[0];
    if (!picked) return { note: null };

    const { book, type, content, position } = await this.prisma.note.update({
      where: { id: picked.id, userId },
      data: { lastShownOn: today },
      include: { book: { select: { id: true, title: true, progressUnit: true } } },
    });
    return { note: { book, type, content, position } };
  }

  @Get(':id')
  async getBook(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const saved = await this.prisma.book.findUnique({
      where: { id, userId: req.user.id },
      include: {
        ...GOAL_INCLUDE,
        logs: { orderBy: [{ date: 'desc' }, { startValue: 'desc' }] },
        notes: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!saved) throw new NotFoundException('책이 없습니다');
    const { logs, notes, ...book } = saved;
    const rounds = await this.prisma.book.findMany({
      where: { workId: book.workId, userId: req.user.id },
      orderBy: { round: 'asc' },
      select: { id: true, round: true, status: true, finishedOn: true, rating: true },
    });
    return {
      ...processBook(book),
      rounds: rounds.map(({ finishedOn, ...round }) => ({
        ...round,
        finishedOn: finishedOn && finishedOn.toISOString().slice(0, 10),
      })),
      position: Math.max(0, ...logs.map(({ endValue }) => endValue)),
      logs: logs.map(({ id, date, startValue, endValue }) => ({
        id,
        date: date.toISOString().slice(0, 10),
        startValue,
        endValue,
      })),
      notes: notes.map(({ id, type, content, position, date, createdAt }) => ({
        id,
        type,
        content,
        position,
        date: date.toISOString().slice(0, 10),
        createdAt,
      })),
    };
  }

  @Post()
  async createBook(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const input = (body ?? {}) as { isbn13?: unknown; coverUrl?: unknown; sourceUrl?: unknown };
    const isbn13 = typeof input.isbn13 === 'string' ? processIsbn13(input.isbn13) : null;
    const data = {
      ...processBookInput(body),
      goalId: await processGoalId(this.prisma, body, userId),
      userId,
      isbn13,
      coverUrl: processYes24Url(input.coverUrl),
      sourceUrl: processYes24Url(input.sourceUrl),
    };
    const processSaved = () => this.prisma.book.findFirst({ where: { userId, isbn13 }, orderBy: { round: 'desc' } });
    const processExists = (id?: string) => new ConflictException({ message: '이미 서재에 있는 책입니다', id });
    const saved = isbn13 && (await processSaved());
    if (saved) throw processExists(saved.id);
    try {
      const { id } = await this.prisma.book.create({ data });
      return { id };
    } catch (error) {
      // 같은 책을 동시에 두 번 추가했다
      if (!isbn13 || !(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      throw processExists((await processSaved())?.id);
    }
  }

  // 장르를 저장하기 전에 등록한 책을 YES24의 분류로 채운다. 화면이 한 권씩 부른다
  @Post(':id/genre')
  async fillGenre(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    const book = await this.prisma.book.findUnique({ where: { id, userId } });
    if (!book) throw new NotFoundException('책이 없습니다');
    // ISBN이 없으면 같은 책인지 알 수 없어 찾지 않는다
    const genre = book.isbn13 ? ((await this.searchYes24(book.isbn13, 'BOOK'))[0]?.genre ?? null) : null;
    // 찾는 사이에 직접 고른 장르는 덮어쓰지 않는다
    if (genre) await this.prisma.book.updateMany({ where: { id, userId, genre: null }, data: { genre } });
    return { genre };
  }

  // 다시 읽기는 책을 새로 만들어 지난 회차의 기록, 메모, 후기를 그대로 둔다
  @Post(':id/reread')
  async rereadBook(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const book = await this.prisma.book.findUnique({ where: { id, userId } });
    if (!book) throw new NotFoundException('책이 없습니다');
    if (book.status !== 'FINISHED') throw new BadRequestException('완독한 책만 다시 읽을 수 있습니다');

    const { workId, title, author, publisher, isbn13, coverUrl, sourceUrl, genre, format, progressUnit, total } = book;
    const last = await this.prisma.book.findFirst({ where: { workId, userId }, orderBy: { round: 'desc' } });
    if (last && last.id !== id) throw new ConflictException('다음 회차가 이미 있습니다');
    const info = { workId, title, author, publisher, isbn13, coverUrl, sourceUrl, genre, format, progressUnit, total };
    const dates = processDates('READING', (body ?? {}) as Record<string, unknown>);
    try {
      const created = await this.prisma.book.create({
        data: { ...info, ...dates, userId, round: book.round + 1, status: 'READING' },
      });
      return { id: created.id };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      throw new ConflictException('다음 회차가 이미 있습니다');
    }
  }

  // 읽을 예정인 책의 순서. 읽기 시작을 되돌리면 제자리로 가도록 상태가 바뀌어도 지우지 않는다
  @Put('order')
  @HttpCode(204)
  async sortBooks(@Req() req: LoginRequest, @Body() body: unknown) {
    await this.prisma.$transaction(
      processOrderIds(body).map((id, index) =>
        this.prisma.book.updateMany({ where: { id, userId: req.user.id }, data: { sortOrder: index } }),
      ),
    );
  }

  // 올해의 책은 해마다 한 권. id가 null이면 고른 것을 취소한다
  @Put('best/:year')
  @HttpCode(204)
  async pickBestBook(@Req() req: LoginRequest, @Param('year', ParseIntPipe) year: number, @Body() body: unknown) {
    const userId = req.user.id;
    const { id } = (body ?? {}) as { id?: unknown };
    if (id !== null && typeof id !== 'string') throw new BadRequestException('책을 골라 주세요');
    const books = await this.prisma.book.findMany({ where: { userId, status: 'FINISHED' } });
    const picked = books.find((book) => book.id === id);
    if (id !== null && picked?.finishedOn?.getUTCFullYear() !== year) {
      throw new BadRequestException('그해에 완독한 책만 고를 수 있습니다');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.book.updateMany({ where: { userId, bestYear: year }, data: { bestYear: null } });
      if (picked) await tx.book.update({ where: { id: picked.id, userId }, data: { bestYear: year } });
    });
  }

  // 프로젝트를 바꾸면 지금까지 읽은 것도 새 프로젝트의 활동이 된다
  @Patch(':id')
  @HttpCode(204)
  async updateBook(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const where = { id, userId };
    const book = await this.prisma.book.findUnique({ where });
    if (!book) throw new NotFoundException('책이 없습니다');
    const data = processBookInput(body, book);
    const goalId = await processGoalId(this.prisma, body, userId);

    const { _max: last } = await this.prisma.readingLog.aggregate({ where: { bookId: id, userId }, _max: { endValue: true } });
    if (data.progressUnit !== book.progressUnit) {
      const placedNote = await this.prisma.note.findFirst({ where: { bookId: id, userId, position: { not: null } } });
      if (last.endValue !== null || placedNote) throw new BadRequestException('기록을 남긴 책은 기록 단위를 바꿀 수 없습니다');
    }
    if (last.endValue !== null) {
      if (data.progressUnit !== 'PERCENT' && data.total !== null && data.total < last.endValue) {
        throw new BadRequestException('전체 분량은 읽은 위치보다 작을 수 없습니다');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const {
        goalId: newGoalId,
        logs,
        notes,
      } = await tx.book.update({
        where,
        // 완독한 해가 바뀌면 더는 그해의 책이 아니다
        data: { ...data, goalId, bestYear: data.finishedOn?.getUTCFullYear() === book.bestYear ? book.bestYear : null },
        include: { logs: { select: { id: true } }, notes: { select: { id: true } } },
      });
      const event = { userId, type: 'FINISH' as const, refId: id };
      if (data.status !== 'FINISHED' || !data.finishedOn) {
        await tx.activityEvent.deleteMany({ where: event });
      } else if (book.status === 'READING') {
        // 앱을 쓰기 전에 읽은 책은 활동으로 세지 않으려고, 읽는 중이던 책만 남긴다
        await tx.activityEvent.upsert({
          where: { type_refId: { type: 'FINISH', refId: id } },
          create: { ...event, date: data.finishedOn, goalId: newGoalId },
          update: { date: data.finishedOn },
        });
      } else {
        await tx.activityEvent.updateMany({ where: event, data: { date: data.finishedOn } });
      }
      if (newGoalId !== book.goalId) {
        await tx.activityEvent.updateMany({
          where: {
            userId,
            type: { in: ['READING', 'FINISH', 'NOTE'] },
            refId: { in: [id, ...[...logs, ...notes].map((item) => item.id)] },
          },
          data: { goalId: newGoalId },
        });
      }
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteBook(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const logs = await tx.readingLog.findMany({ where: { bookId: id, userId }, select: { id: true, date: true } });
      const notes = await tx.note.findMany({ where: { bookId: id, userId }, select: { id: true } });
      await tx.activityEvent.deleteMany({
        where: {
          userId,
          type: { in: ['READING', 'FINISH', 'NOTE'] },
          refId: { in: [id, ...[...logs, ...notes].map((item) => item.id)] },
        },
      });
      const { count } = await tx.book.deleteMany({ where: { id, userId } });
      if (count === 0) throw new NotFoundException('책이 없습니다');
      const days = new Map(logs.map(({ date }) => [date.getTime(), date]));
      for (const date of days.values()) await processReadingDay(tx, userId, date);
    });
  }
}
