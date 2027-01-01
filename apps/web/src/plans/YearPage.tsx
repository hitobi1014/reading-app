import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processLongDate } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processToday, processTypedDate } from '@/tasks/task';
import { FocusDialog } from './FocusDialog';
import { MAX_FOCUS_COUNT, processMonthDay, type YearPlan } from './plan';
import { PlanGoalCard } from './PlanGoalCard';
import { PlanHeader } from './PlanHeader';
import { usePlan } from './usePlan';
import { useSlide } from './useSlide';

const processFocusText = ({ type, count, dueOn, doneOn }: YearPlan['focuses'][number]) => {
  if (type === 'HABIT') return `${count}일 했어요`;
  return doneOn ? `${processLongDate(doneOn)}에 완료했어요` : `목표일 ${processLongDate(dueOn!)}`;
};

export const YearPage = () => {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const today = processToday();
  const thisYear = today.slice(0, 4);
  const startOn = processTypedDate(`${params.get('year') ?? ''}-01-01`) ?? `${thisYear}-01-01`;
  const year = startOn.slice(0, 4);
  const { plan, isFailed, processLoad } = usePlan('year', startOn);
  const content = useSlide(startOn, !!plan);

  const handleMove = (step: number) => {
    const next = step ? String(Number(year) + step) : thisYear;
    setParams(next === thisYear ? {} : { year: next }, { replace: true });
  };

  const handleSaved = (text: string) => {
    setIsEditing(false);
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <PlanHeader unit="해" text={`${year}년`} isCurrent={year === thisYear} onMove={handleMove} />
      <LoadState name="플랜을" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
      {plan && year <= thisYear && (
        <p className="text-xl font-semibold">
          {plan.recordedDays.length
            ? `${year}년이라는 책에 ${plan.recordedDays.length}일을 적었어요`
            : `${year}년이라는 책에 적은 날이 없어요`}
        </p>
      )}
      {plan && (
        <div ref={content} className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <PlanGoalCard
              title="올해의 목표"
              emptyText={`한 해 동안 챙길 것을 ${MAX_FOCUS_COUNT}개까지 고르고, 한 줄 다짐을 적어 보세요.`}
              resolution={plan.resolution}
              focuses={plan.focuses.map((focus) => ({ ...focus, text: processFocusText(focus) }))}
              back={{ to: `/plan/year?year=${year}`, label: '플랜' }}
              onEdit={() => setIsEditing(true)}
            />
            {year <= thisYear && (
              <Card>
                <CardHeader>
                  <CardTitle>끝낸 것</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className={LIST_CLASS}>
                    <li className="grid gap-1 px-4 py-3">
                      <span className="flex justify-between gap-3">
                        완료한 프로젝트 <strong className="tabular-nums">{plan.doneGoals.length}개</strong>
                      </span>
                      {plan.doneGoals.map(({ id, title, doneOn }) => (
                        <span key={id} className="flex justify-between gap-3 text-sm text-muted-foreground">
                          <span className="min-w-0 wrap-anywhere">{title}</span>
                          <span className="shrink-0">{processMonthDay(doneOn)}</span>
                        </span>
                      ))}
                    </li>
                    <li className="flex justify-between gap-3 px-4 py-3">
                      완독한 책{' '}
                      <strong className="tabular-nums">
                        {plan.bookCount}
                        {plan.bookTarget && ` / ${plan.bookTarget}`}권
                      </strong>
                    </li>
                    <li className="flex justify-between gap-3 px-4 py-3">
                      할 일 <strong className="tabular-nums">{plan.taskCount}개</strong>
                    </li>
                    <li className="flex justify-between gap-3 px-4 py-3">
                      꾸준히 <strong className="tabular-nums">{plan.habitCount}회</strong>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
          {year <= thisYear && (
            <Card>
              <CardHeader>
                <CardTitle>열두 장</CardTitle>
                <span className="text-sm text-muted-foreground">장마다 기록한 날</span>
              </CardHeader>
              <CardContent>
                <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {Array.from({ length: 12 }, (_, index) => {
                    const month = `${year}-${String(index + 1).padStart(2, '0')}`;
                    const days = plan.recordedDays.filter((date) => date.startsWith(month)).map((date) => Number(date.slice(8)));
                    const isNow = month === today.slice(0, 7);
                    return (
                      <li key={month}>
                        <Link
                          to={`/plan/month?month=${month}`}
                          onClick={() => scrollTo(0, 0)}
                          aria-label={`${index + 1}월, ${days.length}일 기록`}
                          aria-current={isNow ? 'date' : undefined}
                          className={`flex h-28 flex-col rounded-sm border p-2.5 outline-ring hover:bg-accent/50 focus-visible:outline-3 ${isNow ? 'border-primary' : ''} ${month > today ? 'text-muted-foreground' : ''}`}
                        >
                          <strong className={isNow ? 'text-primary' : ''}>{index + 1}월</strong>
                          {/* 한 줄이 7일이고, 기록한 날만큼 길다 */}
                          <span aria-hidden="true" className="mt-2 grid gap-1">
                            {[0, 1, 2, 3, 4].map((week) => (
                              <span
                                key={week}
                                className="h-1 rounded-[1px] bg-primary"
                                style={{
                                  width: `${(days.filter((day) => Math.floor((day - 1) / 7) === week).length / 7) * 100}%`,
                                }}
                              />
                            ))}
                          </span>
                          {days.length > 0 && (
                            <span className="mt-auto text-sm leading-none text-muted-foreground tabular-nums">
                              {days.length}일
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {isEditing && plan && (
        <FocusDialog
          path={`year/${startOn}`}
          title="올해의 목표 정하기"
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
