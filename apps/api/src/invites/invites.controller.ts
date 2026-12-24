import { Body, Controller, HttpCode, HttpException, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { processSetCookie } from '../auth/signed-cookie.js';
import { PrismaService } from '../prisma.service.js';

const MAX_WRONG_COUNT = 5;
const BLOCK_TIME = 10 * 60 * 1000;

@Controller('invites')
export class InvitesController {
  // 서버가 다시 켜지면 비워진다. 코드 조합이 8천억 개가 넘어 무작위로 맞히기 어려우므로 DB에는 남기지 않는다
  private readonly wrongAttempts = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly prisma: PrismaService) {}

  @Post('verify')
  @HttpCode(204)
  async verifyCode(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const now = Date.now();
    for (const [ip, { expiresAt }] of this.wrongAttempts) {
      if (expiresAt <= now) this.wrongAttempts.delete(ip);
    }

    // 배포하면 요청이 모두 Vercel을 거치므로, Vercel이 알려 주는 접속자 IP로 구분한다
    const ip = req.get('x-real-ip') ?? req.ip ?? '';
    const previousCount = this.wrongAttempts.get(ip)?.count ?? 0;
    if (previousCount >= MAX_WRONG_COUNT) throw new HttpException('blocked', 429);
    // 동시에 여러 번 보내도 모두 세도록 DB를 조회하기 전에 먼저 센다
    const count = previousCount + 1;
    this.wrongAttempts.set(ip, { count, expiresAt: now + BLOCK_TIME });

    const input = (body as { code?: unknown } | undefined)?.code;
    const code = typeof input === 'string' ? input.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    const invite = await this.prisma.inviteCode.findFirst({
      where: { code, usedAt: null, revokedAt: null, expiresAt: { gt: new Date(now) } },
    });
    if (!invite) {
      throw count >= MAX_WRONG_COUNT ? new HttpException('blocked', 429) : new HttpException('invalid_code', 400);
    }

    this.wrongAttempts.delete(ip);
    processSetCookie(res, 'signup', { inviteId: invite.id });
  }
}
