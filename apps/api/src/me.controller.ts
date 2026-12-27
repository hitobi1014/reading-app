import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Patch, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { LoginGuard, type LoginRequest } from './auth/login.guard.js';
import { processClearCookie } from './auth/signed-cookie.js';
import { ThemeColor, ThemeMode, type User } from './generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

const processMe = ({ id, nickname, role, themeColor, themeMode }: User) => ({
  id,
  nickname,
  role,
  themeColor,
  themeMode,
});

const processThemeColor = (value: unknown) => {
  const color = Object.values(ThemeColor).find((item) => item === value);
  if (value !== undefined && !color) throw new BadRequestException('고를 수 없는 메인 색입니다');
  return color;
};

const processThemeMode = (value: unknown) => {
  const mode = Object.values(ThemeMode).find((item) => item === value);
  if (value !== undefined && !mode) throw new BadRequestException('고를 수 없는 밝기입니다');
  return mode;
};

@Controller('me')
@UseGuards(LoginGuard)
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getMe(@Req() req: LoginRequest) {
    return {
      ...processMe(req.user),
      ...(req.user.role === 'ADMIN' && { newFeedbackCount: await this.prisma.feedback.count({ where: { status: 'NEW' } }) }),
    };
  }

  @Patch()
  async updateMe(@Req() req: LoginRequest, @Body() body: unknown) {
    const { themeColor, themeMode } = (body ?? {}) as { themeColor?: unknown; themeMode?: unknown };
    const user = await this.prisma.user.update({
      where: { id: req.user.id },
      data: { themeColor: processThemeColor(themeColor), themeMode: processThemeMode(themeMode) },
    });
    return processMe(user);
  }

  /** 기록은 모두 사용자를 따라 지워진다. 쓴 초대 코드는 쓴 것으로 남아 다시 가입할 수 없다 */
  @Delete()
  @HttpCode(204)
  async deleteMe(@Req() req: LoginRequest, @Res({ passthrough: true }) res: Response) {
    await this.prisma.user.delete({ where: { id: req.user.id } });
    processClearCookie(res, 'session');
  }
}
