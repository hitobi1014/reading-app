import { useState } from 'react';
import { ChevronLeft, Target } from 'lucide-react';
import { ko } from 'react-day-picker/locale/ko';
import { useLocation, useNavigate, useParams } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { Button } from '@/components/ui/button';
import { LIST_CLASS } from '@/components/list';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processGoalName, processLongDate, processValueText } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processCalendarDate, processDateValue, processToday } from '@/tasks/task';
import {
  processEndOn,
  processFrequencyText,
  processIsActive,
  processIsEnded,
  processLog,
  processWeekCount,
  processHabitRequest,
} from './habit';
import { HabitDeleteButton } from './HabitDeleteButton';
import { HabitDialog } from './HabitDialog';
import { LogDialog } from './LogDialog';
import { useHabits } from './useHabits';

const RECENT_COUNT = 5;

export const HabitPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const back: { to: string; label: string } = useLocation().state?.back ?? { to: '/goals', label: '목표' };
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const { habits, isFailed, isMissing, processLoad, handleLog } = useHabits(setNotice, id);
  const [isAllShown, setIsAllShown] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  /** 양이나 메모를 쓰려고 고른 날 */
  const [loggingDate, setLoggingDate] = useState<string | null>(null);

  const today = processToday();
  const habit = isMissing ? undefined : habits?.[0];
  const endOn = habit && processEndOn(habit);

  const handleDay = (date: string) => {
    if (!habit) return;
    if (habit.isReading) return setNotice({ text: '서재에서 책의 읽은 위치를 기록하면 저절로 체크돼요.' });
    if (habit.dailyAmount !== null) setLoggingDate(date);
    else void handleLog(habit, date, processLog(habit, date) ? undefined : { amount: null });
  };

  const handlePause = async (isPaused: boolean) => {
    const response = await processHabitRequest('PUT', `/${id}/paused`, { isPaused });
    const text = isPaused ? '이번 주부터 쉬어요.' : '다시 시작했어요.';
    setNotice(
      response?.ok
        ? { text, onUndo: () => handlePause(!isPaused) }
        : { text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' },
    );
    if (response?.ok) await processLoad();
  };

  const logs = habit?.logs.toSorted((a, b) => b.date.localeCompare(a.date)) ?? [];

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <PageLink to={back.to} isBack className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
            <ChevronLeft aria-hidden="true" />
            {back.label}
          </PageLink>
          {habit && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                수정
              </Button>
              {!habit.isReading && <HabitDeleteButton habit={habit} onDeleted={() => navigate(back.to, { replace: true })} />}
            </div>
          )}
        </div>
        {habit && (
          <div className="grid gap-1">
            <h1 className="text-3xl wrap-anywhere">{habit.title}</h1>
            <p className="text-muted-foreground">
              {processFrequencyText(habit)}
              {habit.dailyAmount !== null && `, 하루 ${processValueText(habit.dailyAmount, habit.unit)}`}
            </p>
            <p className="text-muted-foreground">
              {processLongDate(habit.startOn)}부터 {endOn ? `${processLongDate(endOn)}까지` : '계속'}
            </p>
            {habit.goal && (
              <PageLink
                to={`/goals/${habit.goal.id}`}
                className="flex min-h-12 items-center gap-2 justify-self-start"
              >
                <Target aria-hidden="true" className="size-5 shrink-0 text-primary" />
                <span className="wrap-anywhere underline decoration-muted-foreground/50 underline-offset-4">
                  {processGoalName(habit.goal)}
                </span>
              </PageLink>
            )}
          </div>
        )}
      </div>
      {isMissing ? (
        <p>삭제했거나 없는 습관이에요. 돌아가 다른 습관을 골라 주세요.</p>
      ) : (
        <LoadState name="습관을" isLoaded={!!habit} isFailed={isFailed} onRetry={processLoad} />
      )}
      {habit?.isPaused && !processIsEnded(habit) && (
        <section aria-label="쉬는 중" className="grid gap-3 rounded-md border bg-card p-4">
          <p>
            <strong>쉬는 중이에요.</strong> 홈에 보이지 않고, 쉬는 주는 이어진 주를 끊지 않아요.
          </p>
          <Button type="button" onClick={() => handlePause(false)}>
            다시 시작
          </Button>
        </section>
      )}
      {habit && habit.startOn > today && <p>아직 시작하지 않았어요. {processLongDate(habit.startOn)}부터 체크할 수 있어요.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {habit && habit.startOn <= today && (
          <Card>
            <CardHeader>
              <CardTitle>
                지금까지 {habit.doneCount}일
                {!processIsEnded(habit) && !habit.isPaused && (
                  <span className="ml-2 text-base font-normal text-muted-foreground">
                    이번 주 {processWeekCount(habit)}/{habit.weekTarget}일
                    {habit.streakWeeks > 0 && `, ${habit.streakWeeks}주 이어짐`}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {habit.isReading && '서재에서 책의 읽은 위치를 기록한 날이에요.'}
                {!habit.isReading &&
                  (habit.dailyAmount === null
                    ? '날짜를 누르면 그날 한 것으로 체크해요. 다시 누르면 취소돼요.'
                    : '날짜를 누르고 그날 한 양을 써 주세요. 테두리만 있는 날은 덜 채운 날이에요.')}
              </p>
              <Calendar
                mode="multiple"
                locale={ko}
                weekStartsOn={1}
                showOutsideDays={false}
                today={processCalendarDate(today)}
                defaultMonth={processCalendarDate(endOn && endOn < today ? endOn : today)}
                startMonth={processCalendarDate(habit.startOn)}
                endMonth={processCalendarDate(endOn && endOn < today ? endOn : today)}
                selected={habit.logs.filter(({ isDone }) => isDone).map(({ date }) => processCalendarDate(date))}
                onSelect={(_, day) => handleDay(processDateValue(day))}
                disabled={(day) => processDateValue(day) > today || !processIsActive(habit, processDateValue(day))}
                modifiers={{ partial: habit.logs.filter(({ isDone }) => !isDone).map(({ date }) => processCalendarDate(date)) }}
                modifiersClassNames={{ partial: '[&_button]:border [&_button]:border-primary' }}
                className="p-0 [&_td]:p-0.5 [--cell-size:--spacing(12)] pointer-fine:[--cell-size:--spacing(12)]"
              />
              {!habit.isReading && (
                <p className="text-sm text-muted-foreground">시작일 전에 한 것도 남기려면 ‘수정’에서 시작일을 앞당겨 주세요.</p>
              )}
            </CardContent>
          </Card>
        )}
        <div className="grid min-w-0 gap-4">
          {logs.length > 0 && !habit?.isReading && (
            <Card>
              <CardHeader>
                <CardTitle>기록과 메모</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className={LIST_CLASS}>
                  {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map(({ date, amount, note }) => (
                    <li key={date}>
                      <button
                        type="button"
                        onClick={() => setLoggingDate(date)}
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                      >
                        <span className="grid min-w-0 flex-1">
                          <span className="text-sm text-muted-foreground">{processLongDate(date)}</span>
                          <span className={`wrap-anywhere ${note ? '' : 'text-muted-foreground'}`}>{note || '메모 쓰기'}</span>
                        </span>
                        {amount !== null && habit && (
                          <strong className="shrink-0 tabular-nums">{processValueText(amount, habit.unit)}</strong>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                {!isAllShown && logs.length > RECENT_COUNT && (
                  <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
                    기록 {logs.length}개 모두 보기
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
          {habit && !habit.isPaused && !processIsEnded(habit) && (
            <Card>
              <CardContent className="flex items-center justify-between">
                <p className="text-muted-foreground">
                  {habit.isReading
                    ? '쉬면 홈에 보이지 않아요. 이어진 주는 끊기지 않아요.'
                    : '바쁘거나 아플 때는 쉬어도 이어진 주가 끊기지 않아요.'}
                </p>
                <Button type="button" variant="outline" onClick={() => handlePause(true)}>
                  이번 주부터 쉬기
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>{' '}
      {isEditing && habit && (
        <HabitDialog
          habit={habit}
          onClose={() => setIsEditing(false)}
          onSaved={(text) => {
            setIsEditing(false);
            setNotice({ text });
            void processLoad();
          }}
        />
      )}
      {habit && loggingDate && (
        <LogDialog
          habit={habit}
          date={loggingDate}
          onClose={() => setLoggingDate(null)}
          onSave={(log) => {
            setLoggingDate(null);
            void handleLog(habit, loggingDate, log);
          }}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
