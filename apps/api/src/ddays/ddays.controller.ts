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
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { processTitle } from '../goals/goals.controller.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processDate, processToday } from '../tasks/task-date.js';

const MAX_PINNED_COUNT = 3;

/** 종류마다 이름 뒤에 붙일 수 있는 말 */
const ENDINGS = {
  UPCOMING: [],
  YEARLY: [],
  SINCE: ['START', 'TOGETHER', 'DO'],
  QUIT: ['QUIT', 'DO'],
} as const;

const processFlag = (value: unknown = false) => {
  if (typeof value !== 'boolean') throw new BadRequestException('켜거나 끄는 값이 올바르지 않습니다');
  return value;
};

// 고른 종류에 쓰지 않는 값은 비운다
const processDdayInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const kind = (['UPCOMING', 'YEARLY', 'SINCE', 'QUIT'] as const).find((value) => value === input.kind);
  if (!kind) throw new BadRequestException('종류가 올바르지 않습니다');
  const ending = ENDINGS[kind].find((value) => value === input.ending) ?? null;
  if (ENDINGS[kind].length && !ending) throw new BadRequestException('이름 뒤에 붙일 말이 올바르지 않습니다');
  const date = processDate(input.date);
  if (kind !== 'UPCOMING' && date > processToday()) throw new BadRequestException('오늘이나 지난 날이어야 합니다');
  return {
    kind,
    title: processTitle(input.title),
    date,
    ending,
    isFromOne: kind === 'SINCE' && processFlag(input.isFromOne),
    hasYears: kind === 'YEARLY' && processFlag(input.hasYears),
    isPinned: processFlag(input.isPinned),
  };
};

@Controller('ddays')
@UseGuards(LoginGuard)
export class DdaysController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getDdays(@Req() req: LoginRequest) {
    const ddays = await this.prisma.dday.findMany({
      where: { userId: req.user.id },
      omit: { userId: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return ddays.map((dday) => ({ ...dday, date: dday.date.toISOString().slice(0, 10) }));
  }

  @Post()
  async createDday(@Req() req: LoginRequest, @Body() body: unknown) {
    const dday = processDdayInput(body);
    if (dday.isPinned) await this.processCheckPin(req.user.id);
    const { id } = await this.prisma.dday.create({ data: { ...dday, userId: req.user.id } });
    return { id };
  }

  @Put(':id')
  @HttpCode(204)
  async updateDday(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const dday = processDdayInput(body);
    if (dday.isPinned) await this.processCheckPin(req.user.id, id);
    const { count } = await this.prisma.dday.updateMany({ where: { id, userId: req.user.id }, data: dday });
    if (count === 0) throw new NotFoundException('디데이가 없습니다');
  }

  @Put(':id/pinned')
  @HttpCode(204)
  async updatePinned(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const isPinned = processFlag((body as { isPinned?: unknown } | undefined)?.isPinned);
    if (isPinned) await this.processCheckPin(req.user.id, id);
    const { count } = await this.prisma.dday.updateMany({ where: { id, userId: req.user.id }, data: { isPinned } });
    if (count === 0) throw new NotFoundException('디데이가 없습니다');
  }

  // 끊은 날을 새 날부터 다시 센다. 지금까지 지킨 날이 가장 길면 최고 기록으로 남긴다
  @Put(':id/restart')
  @HttpCode(204)
  async restartDday(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const date = processDate((body as { date?: unknown } | undefined)?.date);
    const dday = await this.prisma.dday.findUnique({ where: { id, userId: req.user.id, kind: 'QUIT' } });
    if (!dday) throw new NotFoundException('다시 시작할 디데이가 없습니다');
    if (date < dday.date || date > processToday()) throw new BadRequestException('끊은 날부터 오늘까지의 날이어야 합니다');
    const days = (date.getTime() - dday.date.getTime()) / DAY;
    await this.prisma.dday.update({
      where: { id, userId: req.user.id },
      data: { date, bestDays: Math.max(dday.bestDays, days) },
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteDday(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.dday.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('디데이가 없습니다');
  }

  // 지난 디데이는 홈에 보이지 않으므로 세지 않는다
  private async processCheckPin(userId: string, id?: string) {
    const count = await this.prisma.dday.count({
      where: { userId, isPinned: true, id: { not: id }, NOT: { kind: 'UPCOMING', date: { lt: processToday() } } },
    });
    if (count >= MAX_PINNED_COUNT) throw new ConflictException(`홈에는 ${MAX_PINNED_COUNT}개까지 고정할 수 있습니다`);
  }
}
