import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Logger,
  Post,
  Put,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { generateRequestDetails } from 'web-push';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import type { PushDevice } from '../generated/prisma/client.js';
import { HABIT_INCLUDE, processIsLeft } from '../habits/habits.controller.js';
import { PrismaService } from '../prisma.service.js';
import { processToday, SEOUL_OFFSET } from '../tasks/task-date.js';

// 크롬과 삼성 인터넷, 파이어폭스, 사파리, 엣지의 알림 서버. 받은 주소로 서버가 요청을 보내므로 이곳만 허락한다
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?push\.apple\.com|(.+\.)?notify\.windows\.com)$/;

const processEndpoint = (body: unknown) => {
  const { endpoint } = (body ?? {}) as { endpoint?: unknown };
  if (typeof endpoint === 'string' && endpoint.length <= 1000 && URL.canParse(endpoint)) {
    const { protocol, host } = new URL(endpoint);
    if (protocol === 'https:' && PUSH_HOSTS.test(host)) return endpoint;
  }
  throw new BadRequestException('알림을 받을 기기의 주소가 올바르지 않습니다');
};

const processDevice = (body: unknown) => {
  const { keys } = (body ?? {}) as { keys?: { p256dh?: unknown; auth?: unknown } };
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (
    typeof p256dh !== 'string' ||
    typeof auth !== 'string' ||
    Buffer.from(p256dh, 'base64url').length !== 65 ||
    Buffer.from(auth, 'base64url').length !== 16
  ) {
    throw new BadRequestException('알림을 암호화할 열쇠가 올바르지 않습니다');
  }
  return { endpoint: processEndpoint(body), p256dh, auth };
};

/** 지금 서울의 시각. 21:05 */
const processNowTime = () => new Date(Date.now() + SEOUL_OFFSET).toISOString().slice(11, 16);

@Controller('push')
export class PushController {
  private readonly logger = new Logger(PushController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @UseGuards(LoginGuard)
  async getSettings(@Req() req: LoginRequest) {
    const devices = await this.prisma.pushDevice.findMany({ where: { userId: req.user.id }, select: { endpoint: true } });
    return {
      // 비어 있으면 화면에서 알림을 켤 수 없다
      publicKey: process.env.VAPID_PUBLIC_KEY || null,
      remindAt: req.user.remindAt,
      endpoints: devices.map(({ endpoint }) => endpoint),
    };
  }

  /** 이 기기의 알림을 켜거나, 켠 채로 알릴 시각을 바꾼다. 시각은 모든 기기가 함께 쓴다 */
  @Put()
  @HttpCode(204)
  @UseGuards(LoginGuard)
  async saveDevice(@Req() req: LoginRequest, @Body() body: unknown) {
    if (!process.env.VAPID_PUBLIC_KEY) throw new ServiceUnavailableException('알림이 준비되지 않았습니다');
    const userId = req.user.id;
    const { remindAt } = (body ?? {}) as { remindAt?: unknown };
    if (typeof remindAt !== 'string' || !/^([01]\d|2[0-3]):(00|30)$/.test(remindAt)) {
      throw new BadRequestException('알릴 시각은 21:00이나 21:30처럼 30분 단위입니다');
    }
    const device = processDevice(body);
    const saved = await this.prisma.pushDevice.findUnique({ where: { endpoint: device.endpoint } });

    await this.prisma.$transaction([
      // 한 기기에서 다른 사람이 로그인해 켜면 그 사람의 알림만 온다
      this.prisma.pushDevice.upsert({
        where: { endpoint: device.endpoint },
        create: { ...device, userId },
        update: { ...device, userId },
      }),
      this.prisma.user.update({
        where: { id: userId },
        // 이미 지난 시각을 고르면 바로 알리지 않고 내일부터 알린다
        data: { remindAt, ...(remindAt <= processNowTime() && { remindedOn: processToday() }) },
      }),
    ]);
    if (saved?.userId !== userId)
      await this.processSend({ ...device, userId }, '알림을 켰어요. 남은 일이 있는 날에만 알려 드릴게요.');
  }

  @Delete()
  @HttpCode(204)
  @UseGuards(LoginGuard)
  async deleteDevice(@Req() req: LoginRequest, @Body() body: unknown) {
    await this.prisma.pushDevice.deleteMany({ where: { userId: req.user.id, endpoint: processEndpoint(body) } });
  }

  /** Cloud Scheduler가 30분마다 부른다. 알릴 시각이 지났고 오늘 아직 살펴보지 않은 사람에게 남은 일을 알린다 */
  @Post('send')
  @HttpCode(204)
  async sendReminders(@Headers('x-push-secret') secret = '') {
    const expected = process.env.PUSH_SECRET ?? '';
    if (!expected || secret.length !== expected.length || !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))) {
      throw new UnauthorizedException();
    }
    const today = processToday();
    const where = {
      remindAt: { lte: processNowTime() },
      OR: [{ remindedOn: null }, { remindedOn: { lt: today } }],
      pushDevices: { some: {} },
    };
    const users = await this.prisma.user.findMany({ where, select: { id: true, pushDevices: true } });
    await Promise.all(
      users.map(async ({ id, pushDevices }) => {
        // 동시에 두 번 불려도 한 번만 보내도록 먼저 표시한 쪽만 보낸다
        const { count } = await this.prisma.user.updateMany({ where: { ...where, id }, data: { remindedOn: today } });
        const text = count > 0 && (await this.processLeftText(id, today));
        if (text) await Promise.all(pushDevices.map((device) => this.processSend(device, text)));
      }),
    );
  }

  /** 오늘 남은 일을 한 문장으로 쓴다. 남은 것이 없으면 빈 글자 */
  private async processLeftText(userId: string, today: Date) {
    const [taskCount, habits] = await Promise.all([
      this.prisma.task.count({ where: { userId, date: today, doneAt: null } }),
      this.prisma.habit.findMany({ where: { userId }, include: HABIT_INCLUDE }),
    ]);
    const left = habits.filter((habit) => processIsLeft(habit, today));
    const habitCount = left.filter(({ isReading }) => !isReading).length;
    const items = [
      taskCount && `할 일 ${taskCount}개`,
      habitCount && `습관 ${habitCount}개`,
      left.some(({ isReading }) => isReading) && '독서',
    ].filter(Boolean);
    return items.length > 0 ? `오늘 ${items.join(', ')}가 남아 있어요.` : '';
  }

  private async processSend(
    { endpoint, p256dh, auth }: Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth' | 'userId'>,
    text: string,
  ) {
    try {
      const { method, headers, body } = generateRequestDetails({ endpoint, keys: { p256dh, auth } }, text, {
        vapidDetails: {
          // 알림 서버가 문제를 알릴 때 쓰는 주소. https만 받는다
          subject: process.env.APP_URL!.replace(/^http:/, 'https:'),
          publicKey: process.env.VAPID_PUBLIC_KEY!,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
        // 폰이 꺼져 있었으면 3시간까지만 기다린다. 다음 날 아침에 어제 일을 알리지 않게 한다
        TTL: 3 * 60 * 60,
      });
      const response = await fetch(endpoint, {
        method,
        headers: headers as Record<string, string>,
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(10_000),
      });
      // 브라우저에서 알림을 껐거나 앱을 지운 기기다
      if (response.status === 404 || response.status === 410) {
        await this.prisma.pushDevice.deleteMany({ where: { endpoint } });
      } else if (!response.ok) {
        this.logger.error(`알림을 보내지 못했습니다 (${response.status}): ${(await response.text()).slice(0, 300)}`);
      }
    } catch (error) {
      this.logger.error('알림을 보내지 못했습니다', error);
    }
  }
}
