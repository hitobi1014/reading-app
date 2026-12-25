import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { PrismaService } from '../prisma.service.js';

@Controller('tags')
@UseGuards(LoginGuard)
export class TagsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getTags(@Req() req: LoginRequest) {
    const tags = await this.prisma.tag.findMany({ where: { userId: req.user.id }, orderBy: { name: 'asc' } });
    return tags.map(({ name }) => name);
  }
}
