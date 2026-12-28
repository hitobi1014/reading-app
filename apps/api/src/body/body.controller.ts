import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { BODY_METRICS, processFillFat } from './body-metrics.js';

// 재지 않은 수치는 비워 두되, 하나는 있어야 한다
const processBodyInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const processValue = ({ field, max }: { field: string; max: number }) => {
    const value = input[field] ?? null;
    if (value === null) return null;
    if (typeof value !== 'number' || !(value > 0 && value <= max)) throw new BadRequestException('수치가 올바르지 않습니다');
    return Math.round(value * 100) / 100;
  };
  const values = {
    weight: processValue(BODY_METRICS.WEIGHT),
    muscle: processValue(BODY_METRICS.MUSCLE),
    fatMass: processValue(BODY_METRICS.FAT_MASS),
    fatPercent: processValue(BODY_METRICS.FAT_PERCENT),
    waist: processValue(BODY_METRICS.WAIST),
  };
  if (Object.values(values).every((value) => value === null)) throw new BadRequestException('수치를 하나 이상 써 주세요');
  if (values.weight !== null && values.fatMass !== null && values.fatMass > values.weight) {
    throw new BadRequestException('체지방량은 체중보다 클 수 없습니다');
  }
  return values;
};

@Controller('body')
@UseGuards(LoginGuard)
export class BodyController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getLogs(@Req() req: LoginRequest) {
    const logs = await this.prisma.bodyLog.findMany({
      where: { userId: req.user.id },
      select: { date: true, weight: true, muscle: true, fatMass: true, fatPercent: true, waist: true },
      orderBy: { date: 'desc' },
    });
    return logs.map((log) => ({ ...processFillFat(log), date: log.date.toISOString().slice(0, 10) }));
  }

  // 하루에 하나만 두고, 다시 보내면 그날의 수치를 모두 바꾼다
  @Put(':date')
  @HttpCode(204)
  async saveLog(@Req() req: LoginRequest, @Param('date') dateText: string, @Body() body: unknown) {
    const userId = req.user.id;
    const date = processDate(dateText);
    if (date > processToday()) throw new BadRequestException('아직 오지 않은 날에는 기록할 수 없습니다');
    const values = processBodyInput(body);
    await this.prisma.$transaction(async (tx) => {
      const { id } = await tx.bodyLog.upsert({
        where: { userId_date: { userId, date } },
        create: { userId, date, ...values },
        update: values,
      });
      await tx.activityEvent.upsert({
        where: { type_refId: { type: 'BODY_LOG', refId: id } },
        create: { userId, type: 'BODY_LOG', date, refId: id },
        update: {},
      });
    });
  }

  @Delete(':date')
  @HttpCode(204)
  async deleteLog(@Req() req: LoginRequest, @Param('date') dateText: string) {
    const userId = req.user.id;
    const log = await this.prisma.bodyLog.findUnique({ where: { userId_date: { userId, date: processDate(dateText) } } });
    if (!log) throw new NotFoundException('기록이 없습니다');
    await this.prisma.$transaction([
      this.prisma.bodyLog.deleteMany({ where: { id: log.id } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'BODY_LOG', refId: log.id } }),
    ]);
  }
}
