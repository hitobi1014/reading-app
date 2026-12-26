import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { processClientId, processClientTime } from '../client-id.js';
import { type Book, type Note, NoteType, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processToday } from '../tasks/task-date.js';
import { processIsPosition, processLimit } from './reading-logs.controller.js';

const MAX_CONTENT_LENGTH = 5000;

// 요청에 없는 값은 saved에 있던 값을 그대로 쓴다
const processNoteInput = (body: unknown, book: Book, saved?: Note) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const picked = input.type ?? saved?.type;
  const type = Object.values(NoteType).find((value) => value === picked);
  if (!type) throw new BadRequestException('메모의 종류가 올바르지 않습니다');

  const content = input.content ?? saved?.content;
  if (typeof content !== 'string' || !content.trim() || content.length > MAX_CONTENT_LENGTH) {
    throw new BadRequestException(`메모는 1자부터 ${MAX_CONTENT_LENGTH}자까지 쓸 수 있습니다`);
  }

  const position = input.position === undefined ? (saved?.position ?? null) : input.position;
  const limit = processLimit(book);
  if (position !== null && (!processIsPosition(position) || position > limit)) {
    throw new BadRequestException(`위치는 0부터 ${limit}까지의 숫자이며, 소수는 두 자리까지입니다`);
  }
  return { type, content: content.trim(), position };
};

@Controller('books/:bookId/notes')
@UseGuards(LoginGuard)
export class NotesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async createNote(@Req() req: LoginRequest, @Param('bookId', ParseUUIDPipe) bookId: string, @Body() body: unknown) {
    const userId = req.user.id;
    const book = await this.prisma.book.findUnique({ where: { id: bookId, userId } });
    if (!book) throw new NotFoundException('책이 없습니다');
    const data = processNoteInput(body, book);

    // 지운 메모를 되돌리거나 오프라인에서 쓴 메모를 올릴 때는 원래 남긴 시각을 함께 보낸다
    const createdAt = processClientTime((body as { createdAt?: unknown }).createdAt);
    const date = processToday(createdAt);

    const clientId = processClientId(body);
    return this.prisma
      .$transaction(async (tx) => {
        const { id } = await tx.note.create({ data: { ...data, id: clientId, date, createdAt, userId, bookId } });
        await tx.activityEvent.create({ data: { userId, type: 'NOTE', date, refId: id, goalId: book.goalId } });
        return { id };
      })
      .catch(async (error: unknown) => {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
        const saved = clientId && (await this.prisma.note.findUnique({ where: { id: clientId, bookId, userId } }));
        if (!saved) throw new ConflictException('이미 쓰고 있는 고유 번호입니다');
        return { id: saved.id };
      });
  }

  @Patch(':id')
  @HttpCode(204)
  async updateNote(
    @Req() req: LoginRequest,
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const where = { id, bookId, userId: req.user.id };
    const saved = await this.prisma.note.findUnique({ where, include: { book: true } });
    if (!saved) throw new NotFoundException('메모가 없습니다');
    await this.prisma.note.update({ where, data: processNoteInput(body, saved.book, saved) });
  }

  @Delete(':id')
  @HttpCode(204)
  async deleteNote(
    @Req() req: LoginRequest,
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const userId = req.user.id;
    const [{ count }] = await this.prisma.$transaction([
      this.prisma.note.deleteMany({ where: { id, bookId, userId } }),
      this.prisma.activityEvent.deleteMany({ where: { userId, type: 'NOTE', refId: id } }),
    ]);
    if (count === 0) throw new NotFoundException('메모가 없습니다');
  }
}
