import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processReadCookie } from './signed-cookie.js';

export type LoginRequest = Request & { user: User };

@Injectable()
export class LoginGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<LoginRequest>();
    const session = processReadCookie<{ userId: string }>(req, 'session');
    // 삭제된 계정의 쿠키가 남아 있을 수 있어 매번 DB에서 확인한다
    const user = session && (await this.prisma.user.findUnique({ where: { id: session.userId } }));
    if (!user) throw new UnauthorizedException('로그인이 필요합니다');
    req.user = user;
    return true;
  }
}
