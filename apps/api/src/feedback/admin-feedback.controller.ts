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

@Controller('admin/feedback')
@UseGuards(LoginGuard, AdminGuard)
export class AdminFeedbackController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getFeedbacks() {
    return this.prisma.feedback.findMany({
      select: {
        id: true,
        type: true,
        content: true,
        device: true,
        status: true,
        createdAt: true,
        user: { select: { nickname: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Put(':id')
  @HttpCode(204)
  async updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const input = (body as { status?: unknown } | undefined)?.status;
    const status = Object.values(FeedbackStatus).find((item) => item === input);
    if (!status) throw new BadRequestException('고를 수 없는 상태입니다');
    const { count } = await this.prisma.feedback.updateMany({ where: { id }, data: { status } });
    // 보낸 사람이 계정을 삭제하면 의견도 함께 지워진다
    if (count === 0) throw new NotFoundException('없는 의견입니다');
  }
}
