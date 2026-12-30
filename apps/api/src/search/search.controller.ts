import { BadRequestException, Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { GOAL_SELECT, processGoalTitle } from '../goals/goal-id.js';
import { PrismaService } from '../prisma.service.js';
import { processTask, TASK_INCLUDE } from '../tasks/tasks.controller.js';

const MAX_QUERY_LENGTH = 100;
/** 종류마다 보여 주는 수. 더 있으면 찾을 말을 더 쓰게 한다 */
const MAX_COUNT = 20;

@Controller('search')
@UseGuards(LoginGuard)
export class SearchController {
  constructor(private readonly prisma: PrismaService) {}

  /** 띄어 쓴 말이 모두 들어 있는 것을 찾는다. 말마다 제목과 내용 중 어디에 있어도 된다 */
  @Get()
  async search(@Req() req: LoginRequest, @Query('q') query: unknown) {
    if (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(`찾을 말은 ${MAX_QUERY_LENGTH}자까지 쓸 수 있습니다`);
    }
    const words = query.split(/\s+/).filter(Boolean);
    if (!words.length) return { tasks: [], goals: [], habits: [], studies: [], books: [], notes: [] };

    const userId = req.user.id;
    // LIKE에서 아무 글자나 뜻하는 %와 _도 쓴 그대로 찾는다
    const filters = words.map((word) => ({
      contains: word.replace(/[\\%_]/g, String.raw`\$&`),
      mode: 'insensitive' as const,
    }));
    const [tasks, goals, habits, studies, books, notes] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          AND: words.map((word, index) => ({
            OR: [
              { title: filters[index] },
              { description: filters[index] },
              // 태그는 화면에 보이는 대로 #을 붙여 써도 찾는다
              { tags: { some: { name: { ...filters[index], contains: filters[index].contains.replace(/^#(?=.)/, '') } } } },
            ],
          })),
        },
        include: TASK_INCLUDE,
        // 남은 할 일을 먼저, 끝낸 것은 최근에 끝낸 것부터
        orderBy: [{ doneAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
        take: MAX_COUNT,
      }),
      this.prisma.goal.findMany({
        where: { userId, AND: filters.map((filter) => ({ OR: [{ title: filter }, { memo: filter }] })) },
        select: GOAL_SELECT,
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.habit.findMany({
        where: { userId, AND: filters.map((title) => ({ title })) },
        select: { id: true, title: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.study.findMany({
        where: {
          userId,
          AND: filters.map((filter) => ({ OR: [{ title: filter }, { author: filter }, { logs: { some: { memo: filter } } }] })),
        },
        select: {
          id: true,
          title: true,
          author: true,
          type: true,
          coverUrl: true,
          // 메모에 있는 말로 찾았으면 어떤 기록인지 보여 준다
          logs: {
            where: { OR: filters.map((memo) => ({ memo })) },
            select: { memo: true },
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.book.findMany({
        where: { userId, AND: filters.map((filter) => ({ OR: [{ title: filter }, { author: filter }] })) },
        select: { id: true, title: true, author: true, coverUrl: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.note.findMany({
        where: { userId, AND: filters.map((content) => ({ content })) },
        select: { id: true, content: true, book: { select: { id: true, title: true } } },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
    ]);
    return {
      tasks: tasks.map(processTask),
      goals: goals.map((goal) => ({ id: goal.id, title: processGoalTitle(goal) })),
      habits,
      studies: studies.map(({ logs, ...study }) => ({ ...study, memo: logs[0]?.memo ?? null })),
      books,
      notes,
    };
  }
}
