import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import {
  processAddDays,
  processTaskRequest,
  processToday,
  processTypedDate,
  processWeekday,
  type Task,
  WEEKDAYS,
} from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';
import { FocusDialog } from './FocusDialog';
import { FocusList } from './FocusList';
import { MAX_FOCUS_COUNT, processMonday, processSummary, processThisWeek } from './plan';
import { PlaceTasksDialog } from './PlaceTasksDialog';
import { ReviewDialog } from './ReviewDialog';
import { useWeekPlan } from './useWeekPlan';

const processMonthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;

export const PlanPage = () => {
  const [params, setParams] = useSearchParams();
  const today = processToday();
  const thisWeek = processThisWeek();
  // 주소를 직접 고쳐 월요일이 아닌 날을 넣어도 그 주를 보여 준다
  const startOn = processMonday(processTypedDate(params.get('week') ?? '') ?? today);
  const { plan, setPlan, isFailed, lastRequest, processLoad } = useWeekPlan(startOn);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isPlacing, setIsPlacing] = useState(false);
  const days = WEEKDAYS.map((_, index) => processAddDays(startOn, index));
  const openDays = days.filter((day) => day >= today);
  const endOn = days[6];
  const endText = startOn.slice(0, 7) === endOn.slice(0, 7) ? `${Number(endOn.slice(8))}일` : processMonthDay(endOn);

  const handleMove = (week: string) => setParams(week === thisWeek ? {} : { week }, { replace: true });

  const handleCheck = async (task: Task, isDone: boolean) => {
    const request = ++lastRequest.current;
    const doneAt = isDone ? new Date().toISOString() : null;
    setPlan(
      (current) =>
        current && { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, doneAt } : item)) },
    );
    setNotice(isDone ? { text: `‘${task.title}’ 끝냈어요.`, onUndo: () => handleCheck(task, false) } : null);
    const response = await processTaskRequest(isDone ? 'PUT' : 'DELETE', `/${task.id}/done`);
    if (!response?.ok) setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    if (request === lastRequest.current) await processLoad();
  };

  const handleSaved = (text: string) => {
    setIsPicking(false);
    setIsPlacing(false);
    setIsReviewing(false);
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">
        <h1 className="text-3xl">주간 플랜</h1>
        <div className="flex items-center">
          {startOn !== thisWeek && (
            <Button type="button" variant="ghost" className="text-primary" onClick={() => handleMove(thisWeek)}>
              이번 주
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-12"
            aria-label="이전 주"
            onClick={() => handleMove(processAddDays(startOn, -7))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <strong aria-live="polite" className="tabular-nums">
            {processMonthDay(startOn)} ~ {endText}
          </strong>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-12"
            aria-label="다음 주"
            onClick={() => handleMove(processAddDays(startOn, 7))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <LoadState name="플랜을" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
      {plan && startOn <= thisWeek && <p className="text-xl font-semibold">{processSummary(plan)}</p>}
      {plan && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="grid min-w-0 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>집중할 목표</CardTitle>
                <Button type="button" variant="outline" onClick={() => setIsPicking(true)}>
                  {plan.focuses.length ? '바꾸기' : '목표 고르기'}
                </Button>
              </CardHeader>
              <CardContent>
                {plan.focuses.length ? (
                  <FocusList focuses={plan.focuses} back={{ to: `/plan?week=${startOn}`, label: '플랜' }} />
                ) : (
                  <p className="text-muted-foreground">
                    이 주에 먼저 챙길 프로젝트나 습관을 {MAX_FOCUS_COUNT}개까지 골라 보세요.
                  </p>
                )}
                {plan.focuses.length > 0 && plan.others.length > 0 && (
                  <p className="text-sm text-muted-foreground wrap-anywhere">
                    다른 곳에 한 일: {plan.others.map(({ title, count }) => `${title} ${count}개`).join(', ')}
                  </p>
                )}
              </CardContent>
            </Card>
            {endOn <= today && (
              <Card>
                <CardHeader>
                  <CardTitle>돌아보기</CardTitle>
                  <Button type="button" variant={plan.isReviewed ? 'outline' : 'default'} onClick={() => setIsReviewing(true)}>
                    {plan.isReviewed ? '수정' : '돌아보기 시작'}
                  </Button>
                </CardHeader>
                <CardContent>
                  {[
                    { name: '잘된 것', text: plan.good },
                    { name: '바꿀 것', text: plan.change },
                  ].map(
                    ({ name, text }) =>
                      text && (
                        <div key={name}>
                          <h3 className="font-semibold">{name}</h3>
                          <p className="wrap-anywhere">{text}</p>
                        </div>
                      ),
                  )}
                  {!plan.isReviewed && <p className="text-muted-foreground">잘된 것과 바꿀 것을 적고 다음 주 목표를 골라요.</p>}
                </CardContent>
              </Card>
            )}
          </div>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <CardTitle>요일별 할 일</CardTitle>
                {plan.tasks.length > 0 && (
                  <span className="text-sm text-muted-foreground">
                    {plan.tasks.length}개 중 {plan.tasks.filter(({ doneAt }) => doneAt).length}개 완료
                  </span>
                )}
              </div>
              {openDays.length > 0 && (
                <Button type="button" variant="outline" onClick={() => setIsPlacing(true)}>
                  보관함에서 가져오기
                </Button>
              )}
            </CardHeader>
            <CardContent className="gap-0">
              {days.map((day) => {
                const tasks = plan.tasks.filter(({ date }) => date === day);
                const name = `${WEEKDAYS[processWeekday(day) - 1]}요일`;
                return (
                  <section key={day} aria-label={`${processMonthDay(day)} ${name}`} className="-mx-4 border-t px-4 last:-mb-4">
                    <div className="flex min-h-14 items-center justify-between gap-3">
                      <h3 className={day === today ? 'font-bold text-primary' : 'font-semibold'}>
                        {name} <span className="font-normal tabular-nums">{Number(day.slice(8))}일</span>
                        {day === today && ', 오늘'}
                      </h3>
                      <div className="-mr-4">
                        <AddTaskButton isSmall name={`${name}에 할 일 추가`} defaultDate={day} onSaved={handleSaved} />
                      </div>
                    </div>
                    {tasks.length > 0 && <TaskList tasks={tasks} onCheck={handleCheck} onSaved={handleSaved} />}
                  </section>
                );
              })}
              {startOn === thisWeek && endOn > today && (
                <p className="-mx-4 border-t px-4 pt-4 text-sm text-muted-foreground">일요일부터 이번 주를 돌아볼 수 있어요.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      {isPicking && plan && <FocusDialog plan={plan} onClose={() => setIsPicking(false)} onSaved={handleSaved} />}
      {isReviewing && plan && <ReviewDialog plan={plan} onClose={() => setIsReviewing(false)} onSaved={handleSaved} />}
      {isPlacing && <PlaceTasksDialog days={openDays} onClose={() => setIsPlacing(false)} onSaved={handleSaved} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
