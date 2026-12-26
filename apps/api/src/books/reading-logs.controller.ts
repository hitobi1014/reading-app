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
import { type Book, Prisma, type ReadingLog } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { MAX_TOTAL, processIsStatus } from './books.controller.js';

const DAY_MINUTES = 24 * 60;

const processIsPosition = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && Number(value.toFixed(2)) === value;

// 요청에 없는 값은 saved에 있던 값을 쓰고, 새 기록이면 가장 멀리 읽은 위치에서 시작한다
const processLogInput = (body: unknown, book: Book & { logs: ReadingLog[] }, saved?: ReadingLog) => {
  const input = (body ?? {}) as { date?: unknown; startValue?: unknown; endValue?: unknown; minutes?: unknown };
  const date = input.date === undefined && saved ? saved.date : processDate(input.date);
  if (!date || date > processToday()) throw new BadRequestException('오늘이나 지난 날짜를 골라 주세요');

  const startValue = input.startValue ?? saved?.startValue ?? Math.max(0, ...book.logs.map((log) => log.endValue));
  const endValue = input.endValue ?? saved?.endValue;
  const limit = book.progressUnit === 'PERCENT' ? 100 : (book.total ?? MAX_TOTAL);
  if (!processIsPosition(startValue) || !processIsPosition(endValue) || endValue <= startValue || endValue > limit) {
    throw new BadRequestException(`읽은 위치는 시작보다 크고 ${limit}보다 크지 않은 숫자이며, 소수는 두 자리까지입니다`);
  }

  const minutes = input.minutes === undefined ? (saved?.minutes ?? null) : input.minutes;
  if (minutes !== null && (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > DAY_MINUTES)) {
    throw new BadRequestException('읽은 시간은 1분부터 24시간까지 쓸 수 있습니다');
  }
  if (book.logs.some((log) => log.id !== saved?.id && log.startValue < endValue && log.endValue > startValue)) {
    throw new ConflictException('다른 기록과 읽은 곳이 겹칩니다');
  }
  return { date, startValue, endValue, minutes };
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
        const { id } = await tx.readingLog.create({ data: { userId, bookId, ...data } });
        await tx.activityEvent.create({ data: { userId, type: 'READING', date: data.date, refId: id } });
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
            create: { userId, type: 'FINISH', date: data.date, refId: bookId },
            update: { date: data.date },
          });
        }
        return { id };
      })
      .catch(processConflict);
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
    const [{ count }] = await this.prisma.$transaction([
      this.prisma.readingLog.deleteMany({ where: { id, bookId, userId } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'READING', refId: id } }),
    ]);
    if (count === 0) throw new NotFoundException('기록이 없습니다');
  }

  private async processBook(userId: string, id: string) {
    const book = await this.prisma.book.findUnique({ where: { id, userId }, include: { logs: true } });
    if (!book) throw new NotFoundException('책이 없습니다');
    return book;
  }
}
