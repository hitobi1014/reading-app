import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import type { Book } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday } from '../tasks/task-date.js';

const MONTH_COUNT = 12;

/** 기록 단위 하나가 몇 쪽인지. 전체 쪽수를 모르는 전자책은 300쪽으로 본다 */
const processPageRate = ({ progressUnit, total }: Pick<Book, 'progressUnit' | 'total'>) =>
  ({ PAGE: 1, PERCENT: (total ?? 300) / 100, MINUTE: 1 / 2, EPISODE: 10 })[progressUnit];

/** 오래된 날부터 놓은 날짜로, 이어서 읽은 날의 수를 센다 */
const processStreak = (dates: Date[]) => {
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
    const [days, logs, books] = await Promise.all([
      this.prisma.readingLog.groupBy({ by: ['date'], where: { userId }, orderBy: { date: 'asc' } }),
      this.prisma.readingLog.findMany({
        where: { userId, date: { gte: startOn } },
        select: { date: true, startValue: true, endValue: true, book: { select: { progressUnit: true, total: true } } },
      }),
      this.prisma.book.findMany({
        where: { userId, status: 'FINISHED', finishedOn: { gte: startOn } },
        select: { finishedOn: true },
      }),
    ]);

    return {
      streak: processStreak(days.map(({ date }) => date)),
      /** 이번 달까지 최근 12개월 */
      months: Array.from({ length: MONTH_COUNT }, (_, index) => {
        const month = new Date(Date.UTC(startOn.getUTCFullYear(), startOn.getUTCMonth() + index, 1)).toISOString().slice(0, 7);
        const processIsIn = (date: Date | null) => !!date?.toISOString().startsWith(month);
        const pages = logs
          .filter(({ date }) => processIsIn(date))
          .reduce((sum, { startValue, endValue, book }) => sum + (endValue - startValue) * processPageRate(book), 0);
        return {
          month,
          bookCount: books.filter(({ finishedOn }) => processIsIn(finishedOn)).length,
          pages: Math.round(pages),
        };
      }),
    };
  }
}
