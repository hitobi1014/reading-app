import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard.js';
import { LoginGuard } from '../auth/login.guard.js';
import { FeedbackStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { PushService } from '../push/push.service.js';
import { processPushText } from './feedback.controller.js';

/** 소식은 화면에 있어 실제로 있는지는 알 수 없고, 주소에 쓸 수 있는 모양인지만 본다 */
const UPDATE_ID = /^[a-z0-9-]{1,60}$/;

@Controller('admin/feedback')
@UseGuards(LoginGuard, AdminGuard)
export class AdminFeedbackController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  @Get()
  getFeedbacks() {
    return this.prisma.feedback.findMany({
      select: {
        id: true,
        type: true,
        content: true,
        device: true,
        page: true,
        appVersion: true,
        status: true,
        updateId: true,
        createdAt: true,
        user: { select: { nickname: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Put(':id')
  @HttpCode(204)
  async updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { status: statusInput, updateId = null } = (body ?? {}) as { status?: unknown; updateId?: unknown };
    const status = Object.values(FeedbackStatus).find((item) => item === statusInput);
    if (!status) throw new BadRequestException('고를 수 없는 상태입니다');
    if (updateId !== null && (typeof updateId !== 'string' || !UPDATE_ID.test(updateId))) {
      throw new BadRequestException('업데이트 소식이 올바르지 않습니다');
    }
    const isDone = status === 'DONE';
    const data = { status, updateId: isDone ? updateId : null };
    // 두 번 눌러도 알림은 한 번만 보내도록, 반영함으로 처음 바꾼 때를 가려낸다
    const { count } = await this.prisma.feedback.updateMany({
      where: { id, status: { not: status } },
      data: { ...data, isNewlyDone: isDone },
    });
    if (count === 0) {
      const { count: sameCount } = await this.prisma.feedback.updateMany({ where: { id }, data });
      // 보낸 사람이 계정을 삭제하면 의견도 함께 지워진다
      if (sameCount === 0) throw new NotFoundException('없는 의견입니다');
      return;
    }
    if (!isDone) return;

    const feedback = await this.prisma.feedback.findUnique({
      where: { id },
      select: { content: true, user: { select: { pushDevices: true } } },
    });
    const message = {
      title: '보내 준 의견을 반영했어요',
      body: processPushText(feedback?.content ?? ''),
      url: updateId ? `/updates/${updateId}` : '/feedback',
    };
    await Promise.all((feedback?.user.pushDevices ?? []).map((device) => this.push.processSend(device, message, 24)));
  }
}
