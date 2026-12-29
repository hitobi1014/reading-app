import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { GenreStats } from './GenreStats';
import { MonthChart } from './MonthChart';
import { RatingStats } from './RatingStats';
import { useStats } from './useStats';
import { YearGrass } from './YearGrass';

export const StatsPage = () => {
  const { stats, isFailed, processLoad } = useStats();

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/me" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          프로필
        </Link>
        <h1 className="text-3xl">통계</h1>
      </div>
      <LoadState name="통계를" isLoaded={!!stats} isFailed={isFailed} onRetry={processLoad} />
      {stats && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>이어서 읽은 날</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-muted-foreground">지금</dt>
                  <dd className="text-2xl font-semibold tabular-nums">{stats.streak.current}일</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">가장 길 때</dt>
                  <dd className="text-2xl font-semibold tabular-nums">{stats.streak.longest}일</dd>
                </div>
              </dl>
              {stats.streak.current === 0 && (
                <p className="text-muted-foreground">오늘 읽은 위치를 기록하면 1일부터 세기 시작해요.</p>
              )}
            </CardContent>
          </Card>
          <YearGrass days={stats.days} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <MonthChart
              title="완독한 책"
              unit="권"
              items={stats.months.map(({ month, bookCount }) => ({ month, value: bookCount }))}
            />
            <MonthChart title="읽은 쪽수" unit="쪽" items={stats.months.map(({ month, pages }) => ({ month, value: pages }))} />
          </div>
          {!!stats.finishedBooks?.length && (
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <GenreStats books={stats.finishedBooks} />
              <RatingStats books={stats.finishedBooks} />
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            쪽수로 기록하지 않는 책은 쪽수로 바꿔서 세요. 오디오북 2분은 1쪽, 웹소설 1화는 10쪽이고, 전체 쪽수를 모르는 전자책은
            300쪽으로 봐요.
          </p>
        </>
      )}
    </div>
  );
};
