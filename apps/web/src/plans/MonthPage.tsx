import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processAddMonths, processLongDate } from '@/goals/goal';
import { processDayCount } from '@/habits/habit';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processToday, processTypedDate } from '@/tasks/task';
import { FocusDialog } from './FocusDialog';
import { MAX_FOCUS_COUNT, type MonthPlan } from './plan';
import { PlanHeader } from './PlanHeader';
import { usePlan } from './usePlan';

/** 가장 많이 나아간 프로젝트로 한 문장을 만든다 */
const processMonthSummary = ({ startOn, progresses, weeks }: MonthPlan) => {
  const month = `${Number(startOn.slice(5, 7))}월에`;
  const processGain = ({ from, to }: MonthPlan['progresses'][number]) => (to ?? 0) - (from ?? 0);
  const best = [...progresses].sort((a, b) => processGain(b) - processGain(a))[0];
  if (best && processGain(best) > 0) return `${month} ‘${best.title}’ 진행률이 ${best.from}%에서 ${best.to}%로 올랐어요`;
  const doneCount = weeks.reduce((sum, { count }) => sum + count, 0);
  return doneCount ? `${month} 한 일이 ${doneCount}개예요` : `${month} 끝낸 일이 없어요`;
};

export const MonthPage = () => {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const today = processToday();
  const thisMonth = `${today.slice(0, 7)}-01`;
  const startOn = processTypedDate(`${params.get('month') ?? ''}-01`) ?? thisMonth;
  const { plan, isFailed, processLoad } = usePlan('month', startOn);
  const maxCount = Math.max(1, ...(plan?.weeks ?? []).map(({ count }) => count));
  const back = { to: `/plan/month?month=${startOn.slice(0, 7)}`, label: '플랜' };

  const handleMove = (step: number) => {
    const month = step ? processAddMonths(startOn, step) : thisMonth;
    setParams(month === thisMonth ? {} : { month: month.slice(0, 7) }, { replace: true });
  };

  const handleSaved = (text: string) => {
    setIsEditing(false);
    setNotice({ text });
    void processLoad();
  };

  const processFocusText = ({ id, type, count }: MonthPlan['focuses'][number]) => {
    if (type === 'HABIT') return `${count}일 했어요`;
    const progress = plan?.progresses.find((item) => item.id === id);
    if (!progress) return '이 달에는 하지 않는 프로젝트예요';
    return progress.to === null ? '할 일을 추가해 주세요' : `진행률 ${progress.from}%에서 ${progress.to}%`;
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <PlanHeader
        unit="달"
        text={`${startOn.slice(0, 4)}년 ${Number(startOn.slice(5, 7))}월`}
        isCurrent={startOn === thisMonth}
        onMove={handleMove}
      />
      <LoadState name="플랜을" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
      {plan && startOn <= thisMonth && <p className="text-xl font-semibold wrap-anywhere">{processMonthSummary(plan)}</p>}
      {plan && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>이달의 목표</CardTitle>
                <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                  {plan.focuses.length || plan.resolution ? '수정' : '목표 정하기'}
                </Button>
              </CardHeader>
              <CardContent>
                {plan.resolution && <p className="text-lg wrap-anywhere">{plan.resolution}</p>}
                {plan.focuses.length > 0 && (
                  <ul className={LIST_CLASS}>
                    {plan.focuses.map((focus) => (
                      <li key={focus.id}>
                        <Link
                          to={`/${focus.type === 'GOAL' ? 'goals' : 'habits'}/${focus.id}`}
                          state={{ back }}
                          onClick={() => scrollTo(0, 0)}
                          className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                        >
                          <span className="min-w-0 wrap-anywhere">
                            {focus.title}
                            <span className="block text-sm text-muted-foreground">{processFocusText(focus)}</span>
                          </span>
                          <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {!plan.focuses.length && !plan.resolution && (
                  <p className="text-muted-foreground">
                    이 달에 먼저 챙길 것을 {MAX_FOCUS_COUNT}개까지 고르고, 한 줄 다짐을 적어 보세요.
                  </p>
                )}
              </CardContent>
            </Card>
            {startOn >= thisMonth && plan.dues.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>다가오는 목표일</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className={LIST_CLASS}>
                    {plan.dues.map(({ id, title, dueOn }) => (
                      <li key={id} className="flex flex-wrap justify-between gap-x-3 px-4 py-3">
                        <span className="wrap-anywhere">{title}</span>
                        <span className="text-muted-foreground">
                          {processLongDate(dueOn)}, {dueOn === today ? '오늘' : `${processDayCount(today, dueOn)}일 남음`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
          {startOn <= thisMonth && (
            <div className="grid min-w-0 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>주별로 끝낸 일</CardTitle>
                  <span className="text-sm text-muted-foreground">
                    모두 {plan.weeks.reduce((sum, { count }) => sum + count, 0)}개
                  </span>
                </CardHeader>
                <CardContent>
                  <ul className="flex items-end gap-1 sm:gap-3">
                    {plan.weeks.map((week) => {
                      const isNow = week.startOn <= today && today <= week.endOn;
                      const from = Number(week.startOn.slice(8));
                      const to = Number(week.endOn.slice(8));
                      return (
                        <li key={week.startOn} className="grid min-w-0 flex-1 justify-items-center gap-1 text-center">
                          <strong className="tabular-nums">
                            {week.count}
                            <span className="sr-only">개</span>
                          </strong>
                          <span aria-hidden="true" className="flex h-24 w-full max-w-12 items-end border-b">
                            <span
                              className="w-full rounded-t-sm bg-primary"
                              style={{ height: `${(week.count / maxCount) * 100}%` }}
                            />
                          </span>
                          <span
                            className={`text-sm tabular-nums ${isNow ? 'font-semibold text-primary' : 'text-muted-foreground'}`}
                          >
                            {from === to ? from : `${from}~${to}`}
                            <span className="sr-only">일</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
              {plan.progresses.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>진행률의 변화</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className={LIST_CLASS}>
                      {plan.progresses.map(({ id, title, from, to }) => (
                        <li key={id} className="grid gap-2 px-4 py-3">
                          <span className="flex flex-wrap justify-between gap-x-3">
                            <span className="wrap-anywhere">{title}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {to === null ? '할 일 없음' : from === to ? `${to}%, 그대로` : `${from}%에서 ${to}%`}
                            </span>
                          </span>
                          {/* 옅은 부분까지가 달이 시작할 때, 진한 부분이 이 달에 바뀐 만큼이다 */}
                          <span aria-hidden="true" className="flex h-2 overflow-hidden rounded-sm bg-muted">
                            <span className="bg-primary/40" style={{ width: `${Math.min(from ?? 0, to ?? 0)}%` }} />
                            <span className="bg-primary" style={{ width: `${Math.max(0, (to ?? 0) - (from ?? 0))}%` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
      {isEditing && plan && (
        <FocusDialog
          path={`month/${startOn}`}
          title="이달의 목표 정하기"
          focuses={plan.focuses}
          resolution={plan.resolution}
          onClose={() => setIsEditing(false)}
          onSaved={handleSaved}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
