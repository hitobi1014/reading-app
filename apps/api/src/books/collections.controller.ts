import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processOrderIds } from '../tasks/tasks.controller.js';

const MAX_NAME_LENGTH = 40;

const processName = (body: unknown) => {
  const { name } = (body ?? {}) as { name?: unknown };
  if (typeof name !== 'string' || !name.trim() || name.trim().length > MAX_NAME_LENGTH) {
    throw new BadRequestException(`컬렉션 이름은 1자부터 ${MAX_NAME_LENGTH}자까지 쓸 수 있습니다`);
  }
  return name.trim();
};

const processNameError = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictException('같은 이름의 컬렉션이 있습니다');
  }
  throw error;
};

@Controller()
@UseGuards(LoginGuard)
export class CollectionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('collections')
  async getCollections(@Req() req: LoginRequest) {
    const collections = await this.prisma.collection.findMany({
      where: { userId: req.user.id },
      select: { id: true, name: true, books: { select: { id: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return collections.map(({ books, ...collection }) => ({ ...collection, bookIds: books.map(({ id }) => id) }));
  }

  @Post('collections')
  async createCollection(@Req() req: LoginRequest, @Body() body: unknown) {
    const { id } = await this.prisma.collection
      .create({ data: { userId: req.user.id, name: processName(body) } })
      .catch(processNameError);
    return { id };
  }

  @Put('collections/:id')
  @HttpCode(204)
  async renameCollection(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { count } = await this.prisma.collection
      .updateMany({ where: { id, userId: req.user.id }, data: { name: processName(body) } })
      .catch(processNameError);
    if (count === 0) throw new NotFoundException('컬렉션이 없습니다');
  }

  @Delete('collections/:id')
  @HttpCode(204)
  async deleteCollection(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.collection.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('컬렉션이 없습니다');
  }

  // 컬렉션에 넣을 책을 모두 받아 바꾼다. 다른 기기에서 지웠거나 내 것이 아닌 책은 건너뛴다
  @Put('collections/:id/books')
  @HttpCode(204)
  async updateBooks(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const ids = processOrderIds(body);
    const collection = await this.prisma.collection.findUnique({ where: { id, userId } });
    if (!collection) throw new NotFoundException('컬렉션이 없습니다');
    const books = await this.prisma.book.findMany({ where: { id: { in: ids }, userId }, select: { id: true } });
    await this.prisma.collection.update({ where: { id, userId }, data: { books: { set: books } } });
  }

  // 책 한 권이 들어갈 컬렉션을 모두 받아 바꾼다
  @Put('books/:id/collections')
  @HttpCode(204)
  async updateCollections(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const userId = req.user.id;
    const ids = processOrderIds(body);
    const book = await this.prisma.book.findUnique({ where: { id, userId } });
    if (!book) throw new NotFoundException('책이 없습니다');
    const collections = await this.prisma.collection.findMany({ where: { id: { in: ids }, userId }, select: { id: true } });
    await this.prisma.book.update({ where: { id, userId }, data: { collections: { set: collections } } });
  }
}
