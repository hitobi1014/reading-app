import { randomInt } from 'node:crypto';
import { ConflictException, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard.js';
import { LoginGuard } from '../auth/login.guard.js';
import { PrismaService } from '../prisma.service.js';

// 0과 O, 1과 I와 L처럼 헷갈리는 글자는 뺐다
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;
const VALID_TIME = 7 * 24 * 60 * 60 * 1000;

const INVITE_FIELDS = {
  id: true,
  code: true,
  expiresAt: true,
  usedAt: true,
  revokedAt: true,
  usedByUser: { select: { nickname: true } },
};

@Controller('admin/invites')
@UseGuards(LoginGuard, AdminGuard)
export class AdminInvitesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getInvites() {
    return this.prisma.inviteCode.findMany({ select: INVITE_FIELDS, orderBy: { createdAt: 'desc' } });
  }

  @Post()
  createInvite() {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    return this.prisma.inviteCode.create({
      data: { code, expiresAt: new Date(Date.now() + VALID_TIME) },
      select: INVITE_FIELDS,
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async revokeInvite(@Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.inviteCode.updateMany({
      where: { id, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new ConflictException('이미 사용했거나 취소한 코드입니다');
  }
}
