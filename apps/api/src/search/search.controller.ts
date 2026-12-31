import { BadRequestException, Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { GOAL_SELECT, processGoalTitle } from '../goals/goal-id.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processToday } from '../tasks/task-date.js';
import { processTask, TASK_INCLUDE } from '../tasks/tasks.controller.js';
import { processHasInitial, processInitialPattern } from './initials.js';

const MAX_QUERY_LENGTH = 100;
/** 종류마다 보여 주는 수. 더 있으면 찾을 말을 더 쓰게 한다 */
const MAX_COUNT = 20;

/** 띄어 쓴 말로 나눈다 */
const processWords = (query: unknown) => {
  if (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH) {
    throw new BadRequestException(`찾을 말은 ${MAX_QUERY_LENGTH}자까지 쓸 수 있습니다`);
  }
  return query.split(/\s+/).filter(Boolean);
};

type DatedItem = { id: string; type: string; title: string; detail: string | null; date: Date };

@Controller('search')
@UseGuards(LoginGuard)
export class SearchController {
  constructor(private readonly prisma: PrismaService) {}

  /** 초성이 든 말에 맞는 기록의 id. Prisma의 조건으로는 정규식을 쓸 수 없어 따로 찾는다 */
  private async processInitialIds(userId: string, word: string) {
    if (!processHasInitial(word)) return [];
    const pattern = processInitialPattern(word);
    const tagPattern = processInitialPattern(word.replace(/^#(?=.)/, ''));
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Task" WHERE "userId" = ${userId}::uuid AND ("title" ~* ${pattern} OR "description" ~* ${pattern})
      UNION ALL SELECT "id" FROM "Tag" WHERE "userId" = ${userId}::uuid AND "name" ~* ${tagPattern}
      UNION ALL SELECT "id" FROM "Goal" WHERE "userId" = ${userId}::uuid AND ("title" ~* ${pattern} OR "memo" ~* ${pattern})
      UNION ALL SELECT "id" FROM "Habit" WHERE "userId" = ${userId}::uuid AND "title" ~* ${pattern}
      UNION ALL SELECT "id" FROM "Study" WHERE "userId" = ${userId}::uuid AND ("title" ~* ${pattern} OR "author" ~* ${pattern})
      UNION ALL SELECT "id" FROM "StudyLog" WHERE "userId" = ${userId}::uuid AND "memo" ~* ${pattern}
      UNION ALL SELECT "id" FROM "Book" WHERE "userId" = ${userId}::uuid AND ("title" ~* ${pattern} OR "author" ~* ${pattern})
      UNION ALL SELECT "id" FROM "Note" WHERE "userId" = ${userId}::uuid AND "content" ~* ${pattern}`;
    return rows.map(({ id }) => id);
  }

  /** 회사, 맡은 프로젝트, 한 일을 한 목록으로 찾는다. 기술은 배열이라 Prisma의 조건으로는 일부만 써서 찾을 수 없다 */
  private processCareers(userId: string, words: string[]) {
    return this.prisma.$queryRaw<{ id: string; careerId: string; title: string; detail: string }[]>`
      SELECT "id", "careerId", "title", "detail" FROM (
        SELECT 1 AS "kind", "id", "id" AS "careerId", "company" AS "title", "role" AS "detail", "startOn" AS "date",
          concat_ws(' ', "company", "role") AS "text"
        FROM "Career" WHERE "userId" = ${userId}::uuid
        UNION ALL
        SELECT 2, "Goal"."id", "careerId", "Goal"."title", "company", "Goal"."startOn",
          concat_ws(' ', "Goal"."title", work."role", "summary", "duties", "results", array_to_string("skills", ' '))
        FROM "CareerWork" AS work JOIN "Career" ON "Career"."id" = "careerId" JOIN "Goal" ON "Goal"."id" = "goalId"
        WHERE "Career"."userId" = ${userId}::uuid
        UNION ALL
        SELECT 3, "CareerLog"."id", "careerId", "title", "company", "date",
          concat_ws(' ', "title", "situation", "solution", "result")
        FROM "CareerLog" JOIN "Career" ON "Career"."id" = "careerId"
        WHERE "userId" = ${userId}::uuid
      ) AS found
      WHERE "text" ~* ALL(${words.map(processInitialPattern)})
      ORDER BY "kind", "date" DESC
      LIMIT ${MAX_COUNT}`;
  }

  /** 띄어 쓴 말이 모두 들어 있는 것을 찾는다. 말마다 제목과 내용 중 어디에 있어도 된다 */
  @Get()
  async search(@Req() req: LoginRequest, @Query('q') query: unknown) {
    const words = processWords(query);
    if (!words.length) return { tasks: [], goals: [], habits: [], studies: [], careers: [], books: [], notes: [] };

    const userId = req.user.id;
    // LIKE에서 아무 글자나 뜻하는 %와 _도 쓴 그대로 찾는다
    const filters = words.map((word) => ({
      contains: word.replace(/[\\%_]/g, String.raw`\$&`),
      mode: 'insensitive' as const,
    }));
    // id는 테이블끼리 겹치지 않으므로 한 목록을 모든 종류에 함께 쓴다
    const byInitials = await Promise.all(words.map(async (word) => ({ id: { in: await this.processInitialIds(userId, word) } })));
    const [tasks, goals, habits, studies, careers, books, notes] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          AND: words.map((word, index) => ({
            OR: [
              byInitials[index],
              { title: filters[index] },
              { description: filters[index] },
              // 태그는 화면에 보이는 대로 #을 붙여 써도 찾는다
              { tags: { some: byInitials[index] } },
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
        where: { userId, AND: filters.map((filter, index) => ({ OR: [byInitials[index], { title: filter }, { memo: filter }] })) },
        select: GOAL_SELECT,
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.habit.findMany({
        where: { userId, AND: filters.map((title, index) => ({ OR: [byInitials[index], { title }] })) },
        select: { id: true, title: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.study.findMany({
        where: {
          userId,
          AND: filters.map((filter, index) => ({
            OR: [
              byInitials[index],
              { title: filter },
              { author: filter },
              { logs: { some: { OR: [byInitials[index], { memo: filter }] } } },
            ],
          })),
        },
        select: {
          id: true,
          title: true,
          author: true,
          type: true,
          coverUrl: true,
          // 메모에 있는 말로 찾았으면 어떤 기록인지 보여 준다
          logs: {
            where: { OR: [...byInitials, ...filters.map((memo) => ({ memo }))] },
            select: { memo: true },
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.processCareers(userId, words),
      this.prisma.book.findMany({
        where: { userId, AND: filters.map((filter, index) => ({ OR: [byInitials[index], { title: filter }, { author: filter }] })) },
        select: { id: true, title: true, author: true, coverUrl: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_COUNT,
      }),
      this.prisma.note.findMany({
        where: { userId, AND: filters.map((content, index) => ({ OR: [byInitials[index], { content }] })) },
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
      careers,
      books,
      notes,
    };
  }

  /**
   * 날짜가 있는 것만 오늘부터 가까운 순서로 찾는다. 플랜에서 언제인지 찾을 때 쓴다.
   * 책, 공부, 습관은 기록마다 같은 이름이 되풀이되므로 마지막으로 한 날만 보여 준다
   */
  @Get('dates')
  async searchDates(@Req() req: LoginRequest, @Query('q') query: unknown) {
    const words = processWords(query);
    if (!words.length) return { upcoming: [], past: [] };
    const userId = req.user.id;
    const today = processToday();

    const processFind = (range: Prisma.Sql) => this.prisma.$queryRaw<DatedItem[]>`
      SELECT "id", "type", "title", "detail", "date" FROM (
        SELECT "Task"."id", CASE WHEN "doneAt" IS NULL THEN 'TASK' ELSE 'DONE_TASK' END AS "type", "title", NULL AS "detail", "date",
          concat_ws(' ', "title", "description", (
            SELECT string_agg('#' || "name", ' ') FROM "_TagToTask" JOIN "Tag" ON "Tag"."id" = "A" WHERE "B" = "Task"."id"
          )) AS "text"
        FROM "Task" WHERE "userId" = ${userId}::uuid
        UNION ALL
        SELECT "id", 'GOAL', "title", NULL, "dueOn", concat_ws(' ', "title", "memo") FROM "Goal" WHERE "userId" = ${userId}::uuid
        UNION ALL
        SELECT "Milestone"."id", 'MILESTONE', "Milestone"."title", "Goal"."title", "Milestone"."dueOn", "Milestone"."title"
        FROM "Milestone" JOIN "Goal" ON "Goal"."id" = "goalId" WHERE "userId" = ${userId}::uuid
        UNION ALL
        SELECT "Book"."id", 'READING', "title", "author", max("date"), concat_ws(' ', "title", "author")
        FROM "ReadingLog" JOIN "Book" ON "Book"."id" = "bookId" WHERE "Book"."userId" = ${userId}::uuid GROUP BY "Book"."id"
        UNION ALL
        SELECT "Note"."id", 'NOTE', "content", "title", "date", "content"
        FROM "Note" JOIN "Book" ON "Book"."id" = "bookId" WHERE "Note"."userId" = ${userId}::uuid
        UNION ALL
        SELECT "Study"."id", 'STUDY', "title", "author", max("date"), concat_ws(' ', "title", "author")
        FROM "StudyLog" JOIN "Study" ON "Study"."id" = "studyId" WHERE "Study"."userId" = ${userId}::uuid GROUP BY "Study"."id"
        UNION ALL
        SELECT "StudyLog"."id", 'STUDY', "memo", "title", "date", "memo"
        FROM "StudyLog" JOIN "Study" ON "Study"."id" = "studyId" WHERE "StudyLog"."userId" = ${userId}::uuid
        UNION ALL
        SELECT "Habit"."id", 'HABIT', "title", NULL, max("date"), "title"
        FROM "HabitLog" JOIN "Habit" ON "Habit"."id" = "habitId" WHERE "userId" = ${userId}::uuid GROUP BY "Habit"."id"
        UNION ALL
        SELECT "CareerLog"."id", 'CAREER', "title", "company", "date", concat_ws(' ', "title", "situation", "solution", "result")
        FROM "CareerLog" JOIN "Career" ON "Career"."id" = "careerId" WHERE "userId" = ${userId}::uuid
      ) AS found
      WHERE "text" ~* ALL(${words.map(processInitialPattern)}) AND ${range}
      LIMIT ${MAX_COUNT}`;
    const [upcoming, past] = await Promise.all([
      processFind(Prisma.sql`"date" >= ${today}::date ORDER BY "date", "title"`),
      processFind(Prisma.sql`"date" < ${today}::date ORDER BY "date" DESC, "title"`),
    ]);
    const processItem = (item: DatedItem) => ({ ...item, date: item.date.toISOString().slice(0, 10) });
    return { upcoming: upcoming.map(processItem), past: past.map(processItem) };
  }
}
