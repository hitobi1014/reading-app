import { timingSafeEqual } from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  Put,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { processDdayNews } from '../ddays/dday-news.js';
import { HABIT_INCLUDE, processIsLeft } from '../habits/habits.controller.js';
import { PrismaService } from '../prisma.service.js';
import { processNowTime, processToday, TIME } from '../tasks/task-date.js';
import { type Message, PushService } from './push.service.js';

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

/** 다음 날 아침에 어제 일을 알리지 않게 오래 기다리지 않는다 */
const WAIT_HOURS = 3;
/** 정한 시각에 서버가 잠깐 멈춰 있었으면 이만큼 늦게라도 알린다 */
const MAX_DELAY_MINUTES = 10;
/** 알림에 한 줄씩 적는 할 일의 수. 나머지는 몇 개인지만 적는다 */
const MAX_LINE_COUNT = 5;
/** 폰 화면에서 두 줄로 넘어가지 않게 제목을 줄인다 */
const MAX_LINE_LENGTH = 30;

// DB의 날짜는 UTC 0시라서 보여 줄 때도 UTC로 맞춘다
const dateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' });

const processShortTitle = (title: string) => {
  const characters = [...title];
  return characters.length > MAX_LINE_LENGTH ? `${characters.slice(0, MAX_LINE_LENGTH).join('')}…` : title;
};

const processTaskLine = ({ title, date }: { title: string; date: Date | null }, today: Date) => {
  return `${processShortTitle(title)} · ${date!.getTime() === today.getTime() ? '오늘' : dateFormat.format(date!)}`;
};

/** 15:00를 오후 3:00로 쓴다 */
const processTimeText = (time: string) => {
  const hour = Number(time.slice(0, 2));
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}${time.slice(2)}`;
};

@Controller('push')
export class PushController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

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
    const { remindAt, isRenewed } = (body ?? {}) as { remindAt?: unknown; isRenewed?: unknown };
    if (typeof remindAt !== 'string' || !TIME.test(remindAt)) {
      throw new BadRequestException('알릴 시각은 21:05처럼 써야 합니다');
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
    // 끊긴 알림을 앱이 저절로 다시 이은 것은 알리지 않는다
    if (saved?.userId !== userId && isRenewed !== true) {
      await this.push.processSend(
        device,
        { title: '알림을 켰어요', body: '남은 할 일이나 디데이가 있는 날에만 알려 드릴게요.' },
        WAIT_HOURS,
      );
    }
  }

  @Delete()
  @HttpCode(204)
  @UseGuards(LoginGuard)
  async deleteDevice(@Req() req: LoginRequest, @Body() body: unknown) {
    await this.prisma.pushDevice.deleteMany({ where: { userId: req.user.id, endpoint: processEndpoint(body) } });
  }

  /** 지금 알림이 온다면 어떤 모습인지 이 기기로 보내 본다. 정한 시각의 알림에는 영향을 주지 않는다 */
  @Post('test')
  @HttpCode(204)
  @UseGuards(LoginGuard)
  async sendTest(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const device = await this.prisma.pushDevice.findFirst({ where: { userId, endpoint: processEndpoint(body) } });
    if (!device) throw new NotFoundException('알림을 켜지 않은 기기입니다');
    const message = (await this.processLeft(userId, processToday())) ?? {
      title: '테스트 알림이에요',
      body: '지금은 남은 할 일이 없어요. 이런 날에는 알림이 오지 않아요.',
    };
    if (!(await this.push.processSend(device, message, WAIT_HOURS))) throw new BadGatewayException('알림을 보내지 못했습니다');
  }

  /** Cloud Scheduler가 1분마다 부른다. 알릴 시각이 지났고 오늘 아직 살펴보지 않은 사람에게 남은 일을, 정한 시각이 된 할 일은 따로 알린다 */
  @Post('send')
  @HttpCode(204)
  async sendReminders(@Headers('x-push-secret') secret = '') {
    const expected = process.env.PUSH_SECRET ?? '';
    if (!expected || secret.length !== expected.length || !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))) {
      throw new UnauthorizedException();
    }
    const today = processToday();
    const now = processNowTime();
    const where = {
      remindAt: { lte: now },
      OR: [{ remindedOn: null }, { remindedOn: { lt: today } }],
      pushDevices: { some: {} },
    };
    const users = await this.prisma.user.findMany({ where, select: { id: true, pushDevices: true } });
    await Promise.all(
      users.map(async ({ id, pushDevices }) => {
        // 동시에 두 번 불려도 한 번만 보내도록 먼저 표시한 쪽만 보낸다
        const { count } = await this.prisma.user.updateMany({ where: { ...where, id }, data: { remindedOn: today } });
        const message = count > 0 && (await this.processLeft(id, today));
        if (message) await Promise.all(pushDevices.map((device) => this.push.processSend(device, message, WAIT_HOURS)));
      }),
    );

    const [hour, minute] = now.split(':').map(Number);
    const from = Math.max(hour * 60 + minute - MAX_DELAY_MINUTES, 0);
    const taskWhere = {
      date: today,
      time: { gte: [Math.floor(from / 60), from % 60].map((part) => String(part).padStart(2, '0')).join(':'), lte: now },
      isReminded: false,
      doneAt: null,
      user: { pushDevices: { some: {} } },
    };
    const tasks = await this.prisma.task.findMany({
      where: taskWhere,
      select: { id: true, title: true, time: true, user: { select: { pushDevices: true } } },
    });
    await Promise.all(
      tasks.map(async ({ id, title, time, user }) => {
        const { count } = await this.prisma.task.updateMany({ where: { ...taskWhere, id }, data: { isReminded: true } });
        const message = { title, body: `${processTimeText(time!)}에 하기로 한 일이에요.`, url: '/' };
        if (count > 0) await Promise.all(user.pushDevices.map((device) => this.push.processSend(device, message, WAIT_HOURS)));
      }),
    );
  }

  /** 오늘까지 끝내지 못한 할 일을 오래된 것부터 번호를 매겨 한 줄씩 적고, 디데이와 오늘 읽지 않은 독서는 번호 없이 적는다. 알릴 것이 없으면 null */
  private async processLeft(userId: string, today: Date): Promise<Message | null> {
    const [tasks, ddays, readingHabit] = await Promise.all([
      this.prisma.task.findMany({
        where: { userId, date: { lte: today }, doneAt: null },
        orderBy: [{ date: 'asc' }, { sortOrder: 'asc' }],
        select: { title: true, date: true },
      }),
      this.prisma.dday.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.habit.findFirst({ where: { userId, isReading: true }, include: HABIT_INCLUDE }),
    ]);
    const isReadingLeft = !!readingHabit && processIsLeft(readingHabit, today);
    const news = ddays.flatMap((dday) => {
      const text = processDdayNews(dday, today);
      return text ? [{ title: processShortTitle(dday.title), text }] : [];
    });
    if (!tasks.length && !news.length) return isReadingLeft ? { title: '독서', body: '오늘은 아직 읽은 기록이 없어요.' } : null;
    if (!tasks.length && news.length === 1 && !isReadingLeft) return { title: news[0].title, body: `${news[0].text}.` };

    const lines = tasks.slice(0, MAX_LINE_COUNT).map((task, index) => `${index + 1}. ${processTaskLine(task, today)}`);
    if (tasks.length > MAX_LINE_COUNT) lines.push(`그 밖에 ${tasks.length - MAX_LINE_COUNT}개`);
    lines.push(...news.slice(0, MAX_LINE_COUNT).map(({ title, text }) => `• ${title} · ${text}`));
    if (isReadingLeft) lines.push('• 독서 · 오늘');
    return { title: tasks.length ? `남은 할 일 ${tasks.length}개` : `디데이 ${news.length}개`, body: lines.join('\n') };
  }
}
