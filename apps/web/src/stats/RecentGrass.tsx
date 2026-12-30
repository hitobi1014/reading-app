import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { Grass } from './Grass';
import { useStats } from './useStats';

/** 홈의 최근 12주. 폰에서는 이어서 읽은 날만 한 줄로 보여 준다. 아직 읽은 기록이 없으면 자리를 차지하지 않는다 */
export const RecentGrass = ({ version }: { version: number }) => {
  const { stats, isFailed, processLoad } = useStats(version);
  const hasDays = !!stats?.days.length;

  if (!hasDays && !isFailed) return null;

  return (
    <Card className="max-md:py-0">
      <CardHeader className="max-md:hidden">
        <CardTitle>최근 12주 독서</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="독서 기록을" isLoaded={hasDays} isFailed={isFailed} onRetry={processLoad} />
        {stats && hasDays && (
          <div className={`${LIST_CLASS} max-md:border-t-0`}>
            <Link
              to="/library/stats"
              onClick={() => scrollTo(0, 0)}
              className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
            >
              <span className="w-54 max-md:hidden">
                <Grass days={stats.days} weekCount={12} />
              </span>
              <span className="flex items-baseline gap-2 tabular-nums md:grid md:gap-1">
                <span className="md:text-sm md:text-muted-foreground">이어서 읽은 날</span>
                <strong className="md:text-2xl">{stats.streak.current}일</strong>
              </span>
              <span className="ml-auto flex min-h-6 items-center text-sm text-muted-foreground">
                통계 보기
                <ChevronRight aria-hidden="true" />
              </span>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
