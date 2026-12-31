import { BadRequestException, Body, Controller, Get, Headers, HttpCode, HttpException, Post, Put, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { FeedbackType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { PushService } from '../push/push.service.js';
import { DAY } from '../tasks/task-date.js';

const MAX_CONTENT_LENGTH = 1000;
/** 관리자의 폰이 바로 울리므로 한 사람이 24시간 동안 보낼 수 있는 수를 막아 둔다 */
const MAX_DAILY_COUNT = 20;
const MAX_PAGE_LENGTH = 40;
const APP_VERSION = /^\d{4}\.\d{1,2}\.\d{1,2}(\.\d{1,3})?$/;
/** 알림에 적는 내용의 길이. 알림 서버는 4KB가 넘는 알림을 받지 않는다 */
const MAX_PUSH_LENGTH = 200;

const TYPE_TEXT = { BUG: '버그를', IMPROVEMENT: '개선사항을', IDEA: '아이디어를' };

const FEEDBACK_FIELDS = { id: true, type: true, content: true, status: true, updateId: true, createdAt: true };

// 앞에 있는 것부터 찾는다. 안드로이드는 Linux, 엣지와 삼성 인터넷은 Chrome이라는 글자도 함께 보낸다
const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
  [/Linux/, 'Linux'],
];
const BROWSERS: [RegExp, string][] = [
  [/SamsungBrowser/, '삼성 인터넷'],
  [/Edg/, 'Edge'],
  [/Whale/, '웨일'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
];

const processDeviceName = (userAgent: string) =>
  [SYSTEMS, BROWSERS].flatMap((names) => names.find(([pattern]) => pattern.test(userAgent))?.[1] ?? []).join(', ') || null;

export const processPushText = (content: string) => {
  const characters = [...content];
  return characters.length > MAX_PUSH_LENGTH ? `${characters.slice(0, MAX_PUSH_LENGTH).join('')}…` : content;
};

const processFeedback = (body: unknown) => {
  const {
    type: typeInput,
    content: contentInput,
    page = null,
    appVersion = null,
  } = (body ?? {}) as { type?: unknown; content?: unknown; page?: unknown; appVersion?: unknown };
  const type = Object.values(FeedbackType).find((item) => item === typeInput);
  if (!type) throw new BadRequestException('고를 수 없는 종류입니다');
  const content = typeof contentInput === 'string' ? contentInput.trim() : '';
  if (!content || content.length > MAX_CONTENT_LENGTH) {
    throw new BadRequestException(`내용은 1자부터 ${MAX_CONTENT_LENGTH}자까지 쓸 수 있습니다`);
  }
  if (page !== null && (typeof page !== 'string' || !page || page.length > MAX_PAGE_LENGTH)) {
    throw new BadRequestException('화면 이름이 올바르지 않습니다');
  }
  if (appVersion !== null && (typeof appVersion !== 'string' || !APP_VERSION.test(appVersion))) {
    throw new BadRequestException('앱 버전이 올바르지 않습니다');
  }
  return { type, content, page, appVersion };
};

@Controller('feedback')
@UseGuards(LoginGuard)
export class FeedbackController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  @Get()
  getFeedbacks(@Req() req: LoginRequest) {
    return this.prisma.feedback.findMany({
      where: { userId: req.user.id },
      select: FEEDBACK_FIELDS,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** 반영된 의견을 확인했다 */
  @Put('seen')
  @HttpCode(204)
  async markSeen(@Req() req: LoginRequest) {
    await this.prisma.feedback.updateMany({ where: { userId: req.user.id, isNewlyDone: true }, data: { isNewlyDone: false } });
  }

  @Post()
  async createFeedback(@Req() req: LoginRequest, @Headers('user-agent') userAgent = '', @Body() body: unknown) {
    const { id: userId, nickname } = req.user;
    const data = processFeedback(body);
    const sentCount = await this.prisma.feedback.count({
      where: { userId, createdAt: { gt: new Date(Date.now() - DAY) } },
    });
    if (sentCount >= MAX_DAILY_COUNT) throw new HttpException('하루에 보낼 수 있는 의견을 모두 보냈습니다', 429);
    const feedback = await this.prisma.feedback.create({
      data: { ...data, userId, device: processDeviceName(userAgent) },
      select: FEEDBACK_FIELDS,
    });

    const devices = await this.prisma.pushDevice.findMany({ where: { user: { role: 'ADMIN' } } });
    const message = {
      title: `${nickname} 님이 ${TYPE_TEXT[data.type]} 알려 줬어요`,
      body: processPushText(data.content),
      url: '/admin',
    };
    // Cloud Run은 응답한 뒤에 하는 일을 멈출 수 있어 다 보내고 답한다. 알림을 못 보내도 의견은 저장되어 있다
    await Promise.all(devices.map((device) => this.push.processSend(device, message, 24)));
    return feedback;
  }
}
