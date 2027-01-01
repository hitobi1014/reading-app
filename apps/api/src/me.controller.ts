import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Patch, Put, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { LoginGuard, type LoginRequest } from './auth/login.guard.js';
import { processClearCookie } from './auth/signed-cookie.js';
import { BookFormat, ThemeColor, ThemeMode, type User } from './generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

const MAX_NICKNAME_LENGTH = 20;

const processMe = ({ id, nickname, role, themeColor, themeMode, defaultFormat }: User) => ({
  id,
  nickname,
  role,
  themeColor,
  themeMode,
  defaultFormat,
});

const processNickname = (value: unknown) => {
  if (value === undefined) return undefined;
  const nickname = typeof value === 'string' ? value.trim() : '';
  if (!nickname || nickname.length > MAX_NICKNAME_LENGTH) {
    throw new BadRequestException(`닉네임은 1자부터 ${MAX_NICKNAME_LENGTH}자까지 쓸 수 있습니다`);
  }
  return nickname;
};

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

const processDefaultFormat = (value: unknown) => {
  const format = Object.values(BookFormat).find((item) => item === value);
  if (value !== undefined && !format) throw new BadRequestException('고를 수 없는 책 종류입니다');
  return format;
};

@Controller('me')
@UseGuards(LoginGuard)
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getMe(@Req() req: LoginRequest) {
    return {
      ...processMe(req.user),
      doneFeedbackCount: await this.prisma.feedback.count({ where: { userId: req.user.id, isNewlyDone: true } }),
      ...(req.user.role === 'ADMIN' && { newFeedbackCount: await this.prisma.feedback.count({ where: { status: 'NEW' } }) }),
    };
  }

  @Patch()
  async updateMe(@Req() req: LoginRequest, @Body() body: unknown) {
    const { nickname, themeColor, themeMode, defaultFormat } = (body ?? {}) as {
      nickname?: unknown;
      themeColor?: unknown;
      themeMode?: unknown;
      defaultFormat?: unknown;
    };
    const user = await this.prisma.user.update({
      where: { id: req.user.id },
      data: {
        nickname: processNickname(nickname),
        themeColor: processThemeColor(themeColor),
        themeMode: processThemeMode(themeMode),
        defaultFormat: processDefaultFormat(defaultFormat),
      },
    });
    return processMe(user);
  }

  /** 시작하기 안내에서 해 본 것. 따로 적어 두지 않고 실제 기록이 있는지 본다 */
  @Get('guide')
  async getGuide(@Req() { user }: LoginRequest) {
    const where = { userId: user.id };
    const [task, goal, habit, book, device] = await Promise.all([
      this.prisma.task.findFirst({ where, select: { id: true } }),
      this.prisma.goal.findFirst({ where, select: { id: true } }),
      // 독서 습관은 가입할 때 저절로 생긴다
      this.prisma.habit.findFirst({ where: { ...where, isReading: false }, select: { id: true } }),
      this.prisma.book.findFirst({ where, select: { id: true } }),
      this.prisma.pushDevice.findFirst({ where, select: { id: true } }),
    ]);
    return { isHidden: user.isGuideHidden, TASK: !!task, GOAL: !!(goal ?? habit), BOOK: !!book, PUSH: !!device };
  }

  /** 할 일이나 알림을 나중에 지워도 안내가 다시 나오지 않게 한다 */
  @Put('guide/hidden')
  @HttpCode(204)
  async hideGuide(@Req() req: LoginRequest) {
    await this.prisma.user.update({ where: { id: req.user.id }, data: { isGuideHidden: true } });
  }

  /** 기록은 모두 사용자를 따라 지워진다. 쓴 초대 코드는 쓴 것으로 남아 다시 가입할 수 없다 */
  @Delete()
  @HttpCode(204)
  async deleteMe(@Req() req: LoginRequest, @Res({ passthrough: true }) res: Response) {
    await this.prisma.user.delete({ where: { id: req.user.id } });
    processClearCookie(res, 'session');
  }
}
