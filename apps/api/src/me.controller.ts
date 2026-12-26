import { BadRequestException, Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from './auth/login.guard.js';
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
  getMe(@Req() req: LoginRequest) {
    return processMe(req.user);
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
}
