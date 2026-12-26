import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { ko } from 'react-day-picker/locale/ko';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { processLongDate, processValueText } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processCalendarDate, processDateValue, processToday } from '@/tasks/task';
import { AmountDialog } from './AmountDialog';
import {
  processEndOn,
  processFrequencyText,
  processIsActive,
  processIsEnded,
  processLog,
  processWeekCount,
  processWeekTarget,
} from './habit';
import { HabitDeleteButton } from './HabitDeleteButton';
import { HabitDialog } from './HabitDialog';
import { useHabits } from './useHabits';

export const HabitPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isFromToday = !!useLocation().state?.isFromToday;
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const { habits, isFailed, isMissing, processLoad, handleLog } = useHabits(setNotice, id);
  const [isEditing, setIsEditing] = useState(false);
  /** 양을 쓰려고 고른 날 */
  const [countingDate, setCountingDate] = useState<string | null>(null);

  const today = processToday();
  const habit = isMissing ? undefined : habits?.[0];
  const endOn = habit && processEndOn(habit);
  const backTo = isFromToday ? '/' : '/goals';

  const handleDay = (date: string) => {
    if (!habit) return;
    if (habit.dailyAmount !== null) setCountingDate(date);
    else void handleLog(habit, date, processLog(habit, date) ? undefined : { amount: null });
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-8 px-5 py-6">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <Link to={backTo} className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
            <ChevronLeft aria-hidden="true" />
            {isFromToday ? '오늘' : '목표'}
          </Link>
          {habit && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                수정
              </Button>
              <HabitDeleteButton habit={habit} onDeleted={() => navigate(backTo, { replace: true })} />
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
          </div>
        )}
      </div>
      {isMissing ? (
        <p>삭제했거나 없는 습관이에요. {isFromToday ? '오늘' : '목표'} 화면에서 다른 습관을 골라 주세요.</p>
      ) : (
        <LoadState name="습관을" isLoaded={!!habit} isFailed={isFailed} onRetry={processLoad} />
      )}
      {habit && habit.startOn > today && (
        <p>아직 시작하지 않았어요. {processLongDate(habit.startOn)}부터 체크할 수 있어요.</p>
      )}
      {habit && habit.startOn <= today && (
        <section className="grid gap-3">
          <h2 className="text-xl">
            지금까지 {habit.doneCount}일
            {!processIsEnded(habit) && (
              <span className="ml-2 font-sans text-base font-normal text-muted-foreground">
                이번 주 {processWeekCount(habit)}/{processWeekTarget(habit)}일
              </span>
            )}
          </h2>
          <p className="text-muted-foreground">
            {habit.dailyAmount === null
              ? '날짜를 누르면 그날 한 것으로 체크해요. 다시 누르면 취소돼요.'
              : '날짜를 누르고 그날 한 양을 써 주세요. 테두리만 있는 날은 덜 채운 날이에요.'}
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
            className="rounded-md border bg-card p-3 [&_td]:p-0.5 [--cell-size:--spacing(12)] pointer-fine:[--cell-size:--spacing(12)]"
          />
          <p className="text-sm text-muted-foreground">시작일 전에 한 것도 남기려면 ‘수정’에서 시작일을 앞당겨 주세요.</p>
        </section>
      )}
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
      {habit && countingDate && (
        <AmountDialog
          habit={habit}
          date={countingDate}
          onClose={() => setCountingDate(null)}
          onSave={(log) => {
            setCountingDate(null);
            void handleLog(habit, countingDate, log);
          }}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
