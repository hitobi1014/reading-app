import { randomBytes } from 'node:crypto';
import { Controller, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { processReadingHabit } from '../habits/reading-habit.js';
import { PrismaService } from '../prisma.service.js';
import { processGoogleLoginUrl, processGoogleProfile, type OAuthAttempt } from './google.js';
import { processClearCookie, processReadCookie, processSetCookie } from './signed-cookie.js';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('google')
  startGoogleLogin(@Res() res: Response) {
    const attempt: OAuthAttempt = {
      state: randomBytes(32).toString('base64url'),
      nonce: randomBytes(32).toString('base64url'),
      codeVerifier: randomBytes(32).toString('base64url'),
    };
    processSetCookie(res, 'oauth', attempt);
    res.redirect(processGoogleLoginUrl(attempt));
  }

  @Get('google/callback')
  async finishGoogleLogin(@Req() req: Request, @Res() res: Response, @Query() query: Record<string, unknown>) {
    const attempt = processReadCookie<OAuthAttempt>(req, 'oauth');
    const signup = processReadCookie<{ inviteId: string }>(req, 'signup');
    processClearCookie(res, 'oauth');

    const result = await this.processLogin(attempt, signup, query).catch((error: unknown) => {
      this.logger.error(error);
      return 'failed' as const;
    });
    if (typeof result === 'string') {
      res.redirect(`${process.env.APP_URL}/?login=${result}`);
      return;
    }

    processClearCookie(res, 'signup');
    processSetCookie(res, 'session', result);
    res.redirect(`${process.env.APP_URL}/`);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    processClearCookie(res, 'session');
  }

  private async processLogin(attempt: OAuthAttempt | null, signup: { inviteId: string } | null, query: Record<string, unknown>) {
    if (!attempt || query.state !== attempt.state) return 'expired' as const;
    if (query.error === 'access_denied') return 'cancelled' as const;
    if (typeof query.code !== 'string') return 'failed' as const;

    const profile = await processGoogleProfile(query.code, attempt);
    const provider_providerUserId = { provider: 'GOOGLE' as const, providerUserId: profile.sub };
    const user = await this.prisma.user.findUnique({ where: { provider_providerUserId } });
    if (user) return { userId: user.id };

    const isAdmin = profile.verifiedEmail?.toLowerCase() === process.env.ADMIN_EMAIL!.trim().toLowerCase();
    if (!isAdmin) return signup ? this.processSignup(profile, signup.inviteId) : ('invite_required' as const);

    const admin = await this.prisma.user.upsert({
      where: { provider_providerUserId },
      update: {},
      create: {
        ...provider_providerUserId,
        nickname: profile.name || '관리자',
        role: 'ADMIN',
        habits: { create: processReadingHabit() },
      },
    });
    return { userId: admin.id };
  }

  private processSignup(profile: { sub: string; name?: string }, inviteId: string) {
    return this.prisma.$transaction(async (tx) => {
      // 같은 코드로 동시에 가입해도 먼저 바꾼 한 사람만 통과한다
      const { count } = await tx.inviteCode.updateMany({
        where: { id: inviteId, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (count === 0) return 'invite_unavailable' as const;

      const user = await tx.user.create({
        data: {
          provider: 'GOOGLE',
          providerUserId: profile.sub,
          nickname: profile.name || '독자',
          usedInvite: { connect: { id: inviteId } },
          habits: { create: processReadingHabit() },
        },
      });
      return { userId: user.id };
    });
  }
}
