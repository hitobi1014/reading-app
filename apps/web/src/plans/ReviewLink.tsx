import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { processAddDays, processToday, processWeekday } from '@/tasks/task';
import { processThisWeek } from './plan';
import { useWeekPlan } from './useWeekPlan';

/** 일요일부터 다음 주 화요일까지, 아직 돌아보지 않은 주가 있으면 알려 준다 */
export const ReviewLink = () => {
  const isSunday = processWeekday(processToday()) === 7;
  const startOn = isSunday ? processThisWeek() : processAddDays(processThisWeek(), -7);
  const { plan } = useWeekPlan(startOn);
  if (!plan || plan.isReviewed || (!plan.doneCount && !plan.focuses.length)) return null;
  return (
    <Link
      to={`/plan?week=${startOn}`}
      className="flex min-h-14 items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
    >
      <span>
        <strong>{isSunday ? '이번 주' : '지난주'} 돌아보기</strong>
        <span className="block text-sm text-muted-foreground">한 일을 확인하고 다음 목표를 골라 보세요.</span>
      </span>
      <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
    </Link>
  );
};
