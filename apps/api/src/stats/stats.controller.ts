import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import type { Book } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday, processWeekStart } from '../tasks/task-date.js';

const MONTH_COUNT = 12;
/** 오늘이 든 주까지 1년 */
const GRASS_WEEK_COUNT = 53;

/** 기록 단위 하나가 몇 쪽인지. 전체 쪽수를 모르는 전자책은 300쪽으로 본다 */
export const processPageRate = ({ progressUnit, total }: Pick<Book, 'progressUnit' | 'total'>) =>
  ({ PAGE: 1, PERCENT: (total ?? 300) / 100, MINUTE: 1 / 2, EPISODE: 10 })[progressUnit];

/** 오래된 날부터 놓은 날짜로, 이어서 읽은 날의 수를 센다 */
export const processStreak = (dates: Date[]) => {
  let current = 0;
  let longest = 0;
  dates.forEach((date, index) => {
    current = index > 0 && date.getTime() - dates[index - 1].getTime() === DAY ? current + 1 : 1;
    longest = Math.max(longest, current);
  });
  // 오늘 아직 읽지 않았으면 어제까지의 수를 보여 준다
  const isGoing = dates.length > 0 && processToday().getTime() - dates[dates.length - 1].getTime() <= DAY;
  return { current: isGoing ? current : 0, longest };
};

@Controller('stats')
@UseGuards(LoginGuard)
export class StatsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getStats(@Req() req: LoginRequest) {
    const userId = req.user.id;
    const today = processToday();
    const startOn = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - MONTH_COUNT + 1, 1));
    const grassStartOn = new Date(processWeekStart(today).getTime() - (GRASS_WEEK_COUNT - 1) * 7 * DAY);
    const [days, allLogs, books] = await Promise.all([
      this.prisma.readingLog.groupBy({ by: ['date'], where: { userId }, orderBy: { date: 'asc' } }),
      this.prisma.readingLog.findMany({
        // 윤년에는 잔디의 첫날이 첫 달의 1일보다 늦을 수 있다
        where: { userId, date: { gte: startOn < grassStartOn ? startOn : grassStartOn } },
        select: {
          id: true,
          date: true,
          startValue: true,
          endValue: true,
          book: { select: { id: true, title: true, progressUnit: true, total: true } },
        },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.book.findMany({
        where: { userId, status: 'FINISHED' },
        select: { finishedOn: true, genre: true, rating: true },
      }),
    ]);

    const logs = allLogs.map(({ date, book: { total, ...book }, ...log }) => ({
      ...log,
      book,
      date: date.toISOString().slice(0, 10),
      pages: (log.endValue - log.startValue) * processPageRate({ ...book, total }),
    }));
    const processPages = (items: typeof logs) => Math.round(items.reduce((sum, { pages }) => sum + pages, 0));

    return {
      streak: processStreak(days.map(({ date }) => date)),
      /** 잔디에 그릴 날 중 읽은 날만 */
      days: days
        .filter(({ date }) => date >= grassStartOn)
        .map((day) => {
          const date = day.date.toISOString().slice(0, 10);
          const dayLogs = logs.filter((log) => log.date === date);
          return {
            date,
            pages: processPages(dayLogs),
            logs: dayLogs.map(({ id, startValue, endValue, book }) => ({ id, startValue, endValue, book })),
          };
        }),
      /** 이번 달까지 최근 12개월 */
      months: Array.from({ length: MONTH_COUNT }, (_, index) => {
        const month = new Date(Date.UTC(startOn.getUTCFullYear(), startOn.getUTCMonth() + index, 1)).toISOString().slice(0, 7);
        return {
          month,
          bookCount: books.filter(({ finishedOn }) => finishedOn?.toISOString().startsWith(month)).length,
          pages: processPages(logs.filter(({ date }) => date.startsWith(month))),
        };
      }),
      /** 지금까지 완독한 책의 장르와 별점. 비율과 평균은 화면에서 낸다 */
      finishedBooks: books.map(({ genre, rating }) => ({ genre, rating })),
    };
  }
}
