import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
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
import { processClientId } from '../client-id.js';
import { type Book, Prisma, type ReadingLog } from '../generated/prisma/client.js';
import { processReadingDay } from '../habits/reading-habit.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processNowTime, processToday, TIME } from '../tasks/task-date.js';
import { MAX_TOTAL, processIsStatus } from './books.controller.js';

export const processIsPosition = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && Number(value.toFixed(2)) === value;

/** 끝까지 읽었을 때의 위치. 전체 분량을 모르면 받을 수 있는 가장 큰 값 */
export const processLimit = ({ progressUnit, total }: Book) => (progressUnit === 'PERCENT' ? 100 : (total ?? MAX_TOTAL));

// 요청에 없는 값은 saved에 있던 값을 쓰고, 새 기록이면 가장 멀리 읽은 위치에서 시작한다
const processLogInput = (body: unknown, book: Book & { logs: ReadingLog[] }, saved?: ReadingLog) => {
  const input = (body ?? {}) as { date?: unknown; time?: unknown; startValue?: unknown; endValue?: unknown };
  const date = input.date === undefined && saved ? saved.date : processDate(input.date);
  if (!date || date > processToday()) throw new BadRequestException('오늘이나 지난 날짜를 골라 주세요');

  // 날짜만 바꾸면 전에 적은 시각은 맞지 않는다
  const { time = saved?.date.getTime() === date.getTime() ? saved.time : null } = input;
  if (time !== null && (typeof time !== 'string' || !TIME.test(time))) {
    throw new BadRequestException('시각은 23:54처럼 써야 합니다');
  }
  // 기기 시계가 조금 빨라도 기록을 버리지 않고 지금으로 저장한다
  const now = processNowTime();
  const isFuture = time !== null && date.getTime() === processToday().getTime() && time > now;

  const startValue = input.startValue ?? saved?.startValue ?? Math.max(0, ...book.logs.map((log) => log.endValue));
  const endValue = input.endValue ?? saved?.endValue;
  const limit = processLimit(book);
  if (!processIsPosition(startValue) || !processIsPosition(endValue) || endValue <= startValue || endValue > limit) {
    throw new BadRequestException(`읽은 위치는 시작보다 크고 ${limit}보다 크지 않은 숫자이며, 소수는 두 자리까지입니다`);
  }

  if (book.logs.some((log) => log.id !== saved?.id && log.startValue < endValue && log.endValue > startValue)) {
    throw new ConflictException('다른 기록과 읽은 곳이 겹칩니다');
  }
  return { date, time: isFuture ? now : time, startValue, endValue };
};

const processConflict = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictException('다른 기록과 읽은 곳이 겹칩니다');
  }
  throw error;
};

@Controller('books/:bookId/logs')
@UseGuards(LoginGuard)
export class ReadingLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async createLog(@Req() req: LoginRequest, @Param('bookId', ParseUUIDPipe) bookId: string, @Body() body: unknown) {
    const userId = req.user.id;
    const book = await this.processBook(userId, bookId);
    const clientId = processClientId(body);
    if (book.logs.some((log) => log.id === clientId)) return { id: clientId };
    const data = processLogInput(body, book);

    // 기록하면서 잠시 중단, 그만 읽기, 완독으로 함께 바꿀 수 있다
    const picked = (body as { status?: unknown }).status;
    if (picked !== undefined && (!processIsStatus(picked) || picked === 'PLANNED')) {
      throw new BadRequestException('상태가 올바르지 않습니다');
    }
    const isPlanned = book.status === 'PLANNED';
    const isEarlier = book.startedOn && book.startedOn > data.date;

    return this.prisma
      .$transaction(async (tx) => {
        const { id } = await tx.readingLog.create({ data: { id: clientId, userId, bookId, ...data } });
        await tx.activityEvent.create({ data: { userId, type: 'READING', date: data.date, refId: id, goalId: book.goalId } });
        await processReadingDay(tx, userId, data.date);
        await tx.book.update({
          where: { id: bookId, userId },
          data: {
            // 읽을 예정이던 책은 읽는 중이 되고, 시작한 날보다 앞선 기록이면 시작한 날을 당긴다
            status: picked ?? (isPlanned ? 'READING' : book.status),
            ...((isPlanned || isEarlier) && { startedOn: data.date }),
            ...(picked && { finishedOn: picked === 'FINISHED' ? data.date : null }),
          },
        });
        if (picked === 'FINISHED') {
          await tx.activityEvent.upsert({
            where: { type_refId: { type: 'FINISH', refId: bookId } },
            create: { userId, type: 'FINISH', date: data.date, refId: bookId, goalId: book.goalId },
            update: { date: data.date },
          });
        }
        return { id };
      })
      .catch(async (error: unknown) => {
        // 같은 기록이 동시에 두 번 왔으면 먼저 저장된 것이 있다
        if (clientId && (await this.prisma.readingLog.findUnique({ where: { id: clientId, bookId, userId } }))) {
          return { id: clientId };
        }
        return processConflict(error);
      });
  }

  @Patch(':id')
  @HttpCode(204)
  async updateLog(
    @Req() req: LoginRequest,
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const userId = req.user.id;
    const book = await this.processBook(userId, bookId);
    const saved = book.logs.find((log) => log.id === id);
    if (!saved) throw new NotFoundException('기록이 없습니다');
    const data = processLogInput(body, book, saved);

    await this.prisma
      .$transaction(async (tx) => {
        await tx.readingLog.update({ where: { id, userId }, data });
        await tx.activityEvent.updateMany({ where: { userId, type: 'READING', refId: id }, data: { date: data.date } });
        await processReadingDay(tx, userId, saved.date);
        await processReadingDay(tx, userId, data.date);
        if (book.startedOn && book.startedOn > data.date) {
          await tx.book.update({ where: { id: bookId, userId }, data: { startedOn: data.date } });
        }
      })
      .catch(processConflict);
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteLog(
    @Req() req: LoginRequest,
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const userId = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const log = await tx.readingLog.findUnique({ where: { id, bookId, userId } });
      if (!log) throw new NotFoundException('기록이 없습니다');
      await tx.readingLog.delete({ where: { id, userId } });
      await tx.activityEvent.deleteMany({ where: { userId, type: 'READING', refId: id } });
      await processReadingDay(tx, userId, log.date);
    });
  }

  private async processBook(userId: string, id: string) {
    const book = await this.prisma.book.findUnique({ where: { id, userId }, include: { logs: true } });
    if (!book) throw new NotFoundException('책이 없습니다');
    return book;
  }
}
