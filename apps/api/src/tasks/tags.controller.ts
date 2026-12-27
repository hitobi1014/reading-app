import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { PrismaService } from '../prisma.service.js';
import { TAG_NAME } from './tasks.controller.js';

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

  // 태그에는 /나 ..도 쓸 수 있어 이름을 주소의 경로에 넣지 않는다

  /** 이름을 newName으로 바꾼다. 이미 있는 이름이면 그 태그로 합친다 */
  @Put()
  @HttpCode(204)
  async renameTag(@Req() req: LoginRequest, @Body() body: unknown) {
    const userId = req.user.id;
    const { name, newName } = (body ?? {}) as { name?: unknown; newName?: unknown };
    if (typeof name !== 'string' || typeof newName !== 'string' || !TAG_NAME.test(newName)) {
      throw new BadRequestException('태그는 빈칸과 # 없이 30자까지 쓸 수 있습니다');
    }
    await this.prisma.$transaction(async (tx) => {
      const tag = await tx.tag.findUnique({
        where: { userId_name: { userId, name } },
        include: { tasks: { select: { id: true } } },
      });
      if (!tag) throw new NotFoundException('태그가 없습니다');
      if (newName === name) return;
      const target = await tx.tag.findUnique({ where: { userId_name: { userId, name: newName } } });
      if (!target) {
        await tx.tag.update({ where: { id: tag.id }, data: { name: newName } });
        return;
      }
      await tx.tag.update({ where: { id: target.id }, data: { tasks: { connect: tag.tasks } } });
      await tx.tag.delete({ where: { id: tag.id } });
    });
  }

  /** 할 일은 그대로 두고 태그만 뗀다 */
  @Delete()
  @HttpCode(204)
  async deleteTag(@Req() req: LoginRequest, @Query('name') name = '') {
    const { count } = await this.prisma.tag.deleteMany({ where: { userId: req.user.id, name } });
    if (count === 0) throw new NotFoundException('태그가 없습니다');
  }
}
