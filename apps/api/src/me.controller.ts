import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from './auth/login.guard.js';

@Controller('me')
@UseGuards(LoginGuard)
export class MeController {
  @Get()
  getMe(@Req() req: LoginRequest) {
    return { nickname: req.user.nickname, role: req.user.role };
  }
}
