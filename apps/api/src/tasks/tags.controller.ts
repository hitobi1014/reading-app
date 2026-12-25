import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { PrismaService } from '../prisma.service.js';

@Controller('tags')
@UseGuards(LoginGuard)
export class TagsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getTags(@Req() req: LoginRequest) {
    const tags = await this.prisma.tag.findMany({ where: { userId: req.user.id } });
    // DB의 언어 설정에 따라 한글 순서가 달라져서 여기에서 정렬한다
    return tags.map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'ko'));
  }
}
