import { Controller, Get, HttpCode, Put, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { BookGenre } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { processPageRate, processStreak } from '../stats/stats.controller.js';
import { processToday, processWeekStart } from '../tasks/task-date.js';

const MAX_LEVEL = 30;
/** 읽은 1쪽은 1XP. 독서 습관은 쪽수로 이미 세므로 습관 체크에 넣지 않는다 */
const XP = { TASK: 5, HABIT_LOG: 5, NOTE: 5, FINISH: 50, STUDY_DONE: 50 };
/** 공부마다 하루에 한 번. 하루에 여러 번 나눠 기록해도 같다 */
const STUDY_DAY_XP = 5;
const GENRE_COUNTS = [5, 10, 30, 50, 100, 500, 1000];

/** 그 레벨이 시작하는 누적 XP */
const processStartXp = (level: number) => 50 * level * (level - 1);

@Controller('level')
@UseGuards(LoginGuard)
export class LevelController {
  constructor(private readonly prisma: PrismaService) {}

  /** XP와 퀘스트 보상은 저장하지 않고 원본 기록에서 계산해, 두 번 지급되지 않고 기록을 지우면 함께 준다 */
  @Get()
  async getLevel(@Req() req: LoginRequest) {
    const userId = req.user.id;
    const where = { userId };
    const [user, savedLogs, savedNotes, books, events, readingHabitLogs, studyDays] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { seenLevel: true } }),
      this.prisma.readingLog.findMany({
        where,
        select: { date: true, startValue: true, endValue: true, book: { select: { progressUnit: true, total: true } } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.note.findMany({ where, select: { date: true } }),
      this.prisma.book.findMany({
        where: { userId, status: 'FINISHED' },
        select: { workId: true, author: true, genre: true, progressUnit: true, total: true },
      }),
      this.prisma.activityEvent.findMany({ where, select: { type: true, refId: true } }),
      this.prisma.habitLog.findMany({ where: { habit: { userId, isReading: true } }, select: { id: true } }),
      this.prisma.studyLog.groupBy({ by: ['studyId', 'date'], where }),
    ]);

    const processWeek = <T extends { date: Date }>(item: T) => ({ ...item, week: processWeekStart(item.date).getTime() });
    const logs = savedLogs.map(processWeek);
    const notes = savedNotes.map(processWeek);
    const readingHabitIds = new Set(readingHabitLogs.map(({ id }) => id));
    const processCount = (type: keyof typeof XP) =>
      events.filter((event) => event.type === type && !readingHabitIds.has(event.refId)).length;
    const processPages = (items: typeof logs) =>
      items.reduce((sum, { startValue, endValue, book }) => sum + (endValue - startValue) * processPageRate(book), 0);

    const processQuests = (week: number) => {
      const weekLogs = logs.filter((log) => log.week === week);
      return [
        { key: 'READ_DAYS', value: new Set(weekLogs.map(({ date }) => date.getTime())).size, target: 3, xp: 40 },
        { key: 'READ_PAGES', value: Math.floor(processPages(weekLogs)), target: 100, xp: 30 },
        { key: 'NOTE', value: notes.filter((note) => note.week === week).length, target: 1, xp: 30 },
      ];
    };
    const questXp = [...new Set([...logs, ...notes].map(({ week }) => week))]
      .flatMap(processQuests)
      .reduce((sum, { value, target, xp }) => sum + (value >= target ? xp : 0), 0);

    const xp =
      Math.floor(processPages(logs)) +
      (Object.keys(XP) as (keyof typeof XP)[]).reduce((sum, type) => sum + processCount(type) * XP[type], 0) +
      studyDays.length * STUDY_DAY_XP +
      questXp;
    let level = 1;
    while (level < MAX_LEVEL && xp >= processStartXp(level + 1)) level += 1;

    const longest = processStreak([...new Set(logs.map(({ date }) => date.getTime()))].map((time) => new Date(time))).longest;
    const authors = [...new Set(books.flatMap(({ author }) => author ?? []))];
    const conditions = [
      { key: 'FIRST_LOG', value: logs.length, target: 1 },
      { key: 'FIRST_NOTE', value: notes.length, target: 1 },
      { key: 'FIRST_FINISH', value: books.length, target: 1 },
      ...[7, 30, 100].map((target) => ({ key: `STREAK_${target}`, value: longest, target })),
      ...[10, 30, 50].map((target) => ({ key: `FINISH_${target}`, value: books.length, target })),
      {
        key: 'THICK_BOOK',
        value: Math.max(
          0,
          ...books.map((book) => (book.total ?? 0) * (book.progressUnit === 'PERCENT' ? 1 : processPageRate(book))),
        ),
        target: 500,
      },
      {
        key: 'SAME_AUTHOR',
        value: Math.max(
          0,
          ...authors.map((author) => new Set(books.filter((book) => book.author === author).map(({ workId }) => workId)).size),
        ),
        target: 3,
      },
      { key: 'NOTE_100', value: notes.length, target: 100 },
      ...Object.values(BookGenre).flatMap((genre) =>
        GENRE_COUNTS.map((target) => ({
          key: `${genre}_${target}`,
          value: books.filter((book) => book.genre === genre).length,
          target,
        })),
      ),
    ];
    const processSaved = async (earned: string[]) => {
      await this.prisma.badge.createMany({ data: earned.map((key) => ({ userId, key })), skipDuplicates: true });
      return this.prisma.badge.findMany({ where });
    };
    let saved = await processSaved(conditions.filter(({ value, target }) => value >= target).map(({ key }) => key));
    const specialist = {
      key: 'SPECIALIST',
      value: Object.values(BookGenre).filter((genre) => saved.some(({ key }) => key === `${genre}_${GENRE_COUNTS[0]}`)).length,
      target: 7,
    };
    if (specialist.value >= specialist.target) saved = await processSaved([specialist.key]);

    return {
      level,
      seenLevel: user.seenLevel,
      xp,
      startXp: processStartXp(level),
      /** 최고 레벨이면 null */
      nextXp: level < MAX_LEVEL ? processStartXp(level + 1) : null,
      quests: processQuests(processWeekStart(processToday()).getTime()),
      badges: [...conditions, specialist].map((condition) => {
        const badge = saved.find(({ key }) => key === condition.key);
        return { ...condition, earnedAt: badge?.createdAt ?? null, isSeen: badge?.isSeen ?? true };
      }),
    };
  }

  /** 새 레벨과 새 배지를 화면에서 봤다 */
  @Put('seen')
  @HttpCode(204)
  async markSeen(@Req() req: LoginRequest) {
    const { level, seenLevel } = await this.getLevel(req);
    const userId = req.user.id;
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { seenLevel: Math.max(level, seenLevel) } }),
      this.prisma.badge.updateMany({ where: { userId }, data: { isSeen: true } }),
    ]);
  }
}
