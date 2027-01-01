import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  type Goal,
  processAddMonths,
  processGoalLabel,
  processGoalName,
  processGoalPercent,
  processGoalRequest,
  processIsWaiting,
  processLongDate,
} from '@/goals/goal';
import { GoalDialog } from '@/goals/GoalDialog';
import { LoadState } from '@/tasks/LoadState';
import { processToday, processTypedDate } from '@/tasks/task';
import { PlanHeader } from './PlanHeader';
import { processDefaultFrom, processEndOn, processPosition, processTimeline, RANGES } from './timeline';
import { TimelineBar } from './TimelineBar';
import { useSlide } from './useSlide';

const processMonthText = (date: string) => `${Number(date.slice(0, 4))}년 ${Number(date.slice(5, 7))}월`;

export const TimelinePage = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  /** 하위를 접은 프로젝트 */
  const [foldedIds, setFoldedIds] = useState<string[]>([]);

  const range = RANGES.find(({ value }) => value === params.get('range')) ?? RANGES[1];
  const defaultFrom = processDefaultFrom(range);
  const from = processTypedDate(`${params.get('from') ?? ''}-01`) ?? defaultFrom;
  const to = processAddMonths(from, range.months);
  const content = useSlide(from, !!goals);
  const today = processPosition(processToday(), from, to);
  const items = processTimeline(goals ?? [], from, to);

  const months = Array.from({ length: range.months }, (_, index) => {
    const date = processAddMonths(from, index);
    return { date, year: date.slice(0, 4), month: Number(date.slice(5, 7)), position: processPosition(date, from, to) };
  });
  // 3년을 한 화면에 볼 때는 달이 너무 촘촘해 1월과 7월만 쓴다
  const ticks = months.filter(({ month }) => range.months <= 12 || month === 1 || month === 7);
  const years = months.filter(
    ({ year, month }, index) =>
      (index === 0 || month === 1) && months.filter((item) => item.year === year).length >= range.yearRoom,
  );

  const processLoad = async () => {
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const processParams = (value: string, month: string | null) => ({
    ...(value !== RANGES[1].value && { range: value }),
    ...(month && { from: month.slice(0, 7) }),
  });

  const handleMove = (step: number) => {
    const next = step ? processAddMonths(from, step * range.step) : defaultFrom;
    setParams(processParams(range.value, next === defaultFrom ? null : next), { replace: true });
  };

  const handleFold = (id: string) =>
    setFoldedIds(foldedIds.includes(id) ? foldedIds.filter((item) => item !== id) : [...foldedIds, id]);

  const processRow = (goal: Goal, under: 'PARENT' | 'CHILD' | null) => {
    const label = processGoalLabel(goal);
    const percent = processGoalPercent(goal);
    const isPercentShown = percent !== null && goal.status !== 'DONE' && !processIsWaiting(goal);
    return (
      <PageLink
        to={`/goals/${goal.id}`}
        state={{ back: { to: `/plan/timeline?${params}`, label: '플랜' } }}
        className={`group grid gap-1.5 pb-2 outline-ring focus-visible:outline-3 lg:min-h-13 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-center lg:gap-6 lg:py-2 ${under === 'CHILD' ? 'pt-2' : 'pt-3'}`}
      >
        {/* 글자가 달과 오늘의 세로선에 겹치지 않게 글자 뒤만 가린다 */}
        <span
          className={`relative z-20 flex min-w-0 items-baseline gap-2 *:bg-card ${under === 'PARENT' ? 'pl-7' : ''} ${under === 'CHILD' ? 'pl-5 lg:pl-7' : ''}`}
        >
          <span
            className={`min-w-0 pr-1 wrap-anywhere group-hover:underline ${under === 'CHILD' ? '' : 'font-semibold'} ${goal.status === 'DONE' ? 'text-muted-foreground' : ''}`}
          >
            {under === 'CHILD' ? goal.title : processGoalName(goal)}
            {goal.career && (
              <span className="ml-2 inline-block rounded-sm bg-accent px-1.5 text-xs leading-5 font-semibold text-primary">경력</span>
            )}
          </span>
          <span className={`ml-auto shrink-0 pl-1 text-sm font-semibold ${label?.color ?? ''}`}>
            {label?.label} {isPercentShown && `${percent}%`}
          </span>
          <span className="sr-only">
            {processLongDate(goal.startOn)}부터 {processLongDate(processEndOn(goal))}까지
            {goal.milestones.length > 0 && `, 중간 목표 ${goal.milestones.length}개`}
          </span>
        </span>
        <TimelineBar goal={goal} from={from} to={to} />
      </PageLink>
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <PlanHeader
        unit="기간"
        text={`${processMonthText(from)} ~ ${processMonthText(processAddMonths(to, -1))}`}
        isCurrent={from === defaultFrom}
        onMove={handleMove}
      />
      <LoadState name="프로젝트를" isLoaded={!!goals} isFailed={isFailed} onRetry={processLoad} />
      {goals && (
        <Card>
          <CardContent className="lg:grid-cols-[auto_minmax(0,1fr)] lg:px-6">
            <fieldset className="grid min-w-0 grid-cols-3 gap-1 lg:w-60">
              <legend className="sr-only">한 화면에 볼 기간</legend>
              {RANGES.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="timeline-range"
                    className="sr-only"
                    checked={range.value === value}
                    onChange={() => setParams(processParams(value, null), { replace: true })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {items.length > 0 && (
              <>
                <p
                  aria-hidden="true"
                  className="order-last flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground lg:order-none lg:justify-self-end"
                >
                  <span className="flex items-center gap-1.5">
                    <span className="flex h-3 w-7 overflow-hidden rounded-[2px] bg-primary/25">
                      <span className="w-1/2 bg-primary" />
                    </span>
                    채운 만큼 진행
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-3 rounded-full border-2 border-foreground" />
                    중간 목표
                  </span>
                </p>
                <div ref={content} className="isolate lg:col-span-2">
                  <div aria-hidden="true" className="lg:pl-86">
                    <div className="relative h-15.5 whitespace-nowrap">
                      {years.map(({ date, year, position }) => (
                        <span
                          key={date}
                          className={`absolute top-0 text-sm font-semibold ${position > 0 ? 'pl-1' : ''}`}
                          style={{ left: `${position}%` }}
                        >
                          {year}
                          <span className={range.months > 12 ? 'max-lg:hidden' : ''}>년</span>
                        </span>
                      ))}
                      {ticks.map(({ date, month, position }) => (
                        <span
                          key={date}
                          className={`absolute top-5.5 text-xs leading-5 text-muted-foreground ${position > 0 ? 'pl-1' : ''}`}
                          style={{ left: `${position}%` }}
                        >
                          {month}
                          <span className={range.months === 12 ? 'max-lg:hidden' : ''}>월</span>
                        </span>
                      ))}
                      {today >= 0 && today < 100 && (
                        <span
                          className="absolute bottom-0 -translate-x-1/2 rounded-[2px] bg-foreground px-1.5 text-xs leading-5 font-semibold text-background"
                          style={{ left: `${today}%` }}
                        >
                          오늘
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="relative border-t">
                    <div aria-hidden="true" className="absolute inset-y-0 right-0 left-0 lg:left-86">
                      {ticks
                        .filter(({ position }) => position > 0)
                        .map(({ date, month, position }) => (
                          <span
                            key={date}
                            className={`absolute inset-y-0 w-px ${month === 1 ? 'bg-muted-foreground/50' : 'bg-border'}`}
                            style={{ left: `${position}%` }}
                          />
                        ))}
                    </div>
                    <ul className="relative lg:divide-y">
                      {items.map(({ goal, children }) => {
                        const isFolded = foldedIds.includes(goal.id);
                        return (
                          <li key={goal.id} className="relative">
                            {children.length > 0 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-expanded={!isFolded}
                                aria-label={`${goal.title}의 하위 프로젝트 ${children.length}개`}
                                onClick={() => handleFold(goal.id)}
                                className="absolute top-0 -left-3.5 z-30 size-12 text-muted-foreground"
                              >
                                {isFolded ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                              </Button>
                            )}
                            {processRow(goal, children.length > 0 ? 'PARENT' : null)}
                            {children.length > 0 && !isFolded && (
                              <ul className="lg:divide-y lg:border-t">
                                {children.map((child) => (
                                  <li key={child.id}>{processRow(child, 'CHILD')}</li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {today >= 0 && today < 100 && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 left-0 z-10 lg:left-86">
                        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${today}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
            {!items.length && (
              <div className="grid gap-3 pt-1 lg:col-span-2 lg:justify-items-start">
                <strong className="text-lg">이 기간에는 프로젝트가 없어요</strong>
                {!goals.length && (
                  <p>
                    프로젝트를 추가하면 시작일부터 목표일까지 막대로 보여 드려요. 겹치는 때와 비는 때를 한눈에 볼 수 있어요.
                  </p>
                )}
                <Button type="button" onClick={() => setIsAdding(true)}>
                  프로젝트 추가
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      {isAdding && <GoalDialog onClose={() => setIsAdding(false)} onSaved={(id) => navigate(`/goals/${id}`)} />}
    </div>
  );
};
