import { useState } from 'react';
import { BookOpen, Check, ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { processLongDate, processValueText } from '@/goals/goal';
import { processToday } from '@/tasks/task';
import {
  type Habit,
  processAmountText,
  processDayCount,
  processFrequencyText,
  processIsActive,
  processIsEnded,
  processLog,
  processWeekCount,
} from './habit';
import { LogDialog } from './LogDialog';

type Props = {
  habits: Habit[];
  /** 습관 화면에서 돌아올 곳. 없으면 목표 화면 */
  back?: { to: string; label: string };
  /** 기록할 날. 없으면 체크 칸을 보이지 않는다 */
  date?: string;
  onLog?: (habit: Habit, date: string, log?: { amount: number | null; note?: string }) => void;
};

export const HabitList = ({ habits, back, date, onLog }: Props) => {
  const [counting, setCounting] = useState<Habit | null>(null);
  const today = processToday();

  const processSubText = (habit: Habit, count: number) => {
    const { startOn, durationDays, doneCount, isPaused, weekTarget, streakWeeks } = habit;
    if (processIsEnded(habit)) return `${durationDays}일 동안 ${doneCount}일 했어요`;
    if (startOn > today) return `${processFrequencyText(habit)}, ${processLongDate(startOn)}부터`;
    if (isPaused) return `${processFrequencyText(habit)}, 쉬는 중`;
    const week = weekTarget ? `이번 주 ${count}/${weekTarget}일` : `이번 주 ${count}일`;
    const streak = streakWeeks ? `, ${streakWeeks}주 이어짐` : '';
    const period = durationDays ? `, ${durationDays}일 중 ${processDayCount(startOn, today) + 1}일째` : '';
    return `${processFrequencyText(habit)}, ${week}${streak}${period}`;
  };

  return (
    <>
      <ul className={LIST_CLASS}>
        {habits.map((habit) => {
          const { id, title, isReading, dailyAmount, unit, step, isPaused, weekTarget } = habit;
          const count = processWeekCount(habit);
          // 쉬는 중이거나 하는 기간이 아니면 체크 칸을 보이지 않는다
          const logDate = !isPaused && date && processIsActive(habit, date) ? date : undefined;
          const log = logDate ? processLog(habit, logDate) : undefined;
          const isDone = !!log?.isDone;
          return (
            <li key={id} className="flex">
              {logDate && isReading && (
                <span className="grid w-13 shrink-0 place-items-center">
                  {isDone ? (
                    <span className="grid size-6 place-items-center rounded-sm bg-primary text-primary-foreground">
                      <Check aria-label="읽었어요" className="size-5" />
                    </span>
                  ) : (
                    <BookOpen aria-hidden="true" className="size-6 text-muted-foreground" />
                  )}
                </span>
              )}
              {logDate && !isReading && dailyAmount === null && (
                <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`${title} 체크`}
                    checked={isDone}
                    onChange={(event) => onLog?.(habit, logDate, event.target.checked ? { amount: null } : undefined)}
                    className="size-6 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                </label>
              )}
              {logDate && dailyAmount !== null && (
                <button
                  type="button"
                  aria-label={isDone ? `${title} 한 양 수정` : `${title} ${processValueText(step, unit)} 더하기`}
                  onClick={() =>
                    isDone
                      ? setCounting(habit)
                      : onLog?.(habit, logDate, { amount: Math.round(((log?.amount ?? 0) + step) * 100) / 100 })
                  }
                  className="grid w-13 shrink-0 place-items-center outline-ring focus-visible:outline-3"
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-6 place-items-center rounded-sm ${isDone ? 'bg-primary text-primary-foreground' : 'border border-primary text-primary'}`}
                  >
                    {isDone ? <Check className="size-5" /> : <Plus className="size-4" />}
                  </span>
                </button>
              )}
              <Link
                to={`/habits/${id}`}
                state={{ back }}
                onClick={() => scrollTo(0, 0)}
                className={`grid min-h-14 min-w-0 flex-1 content-center gap-1 py-3 pr-4 text-left outline-ring focus-visible:outline-3 ${logDate ? '' : 'pl-4'}`}
              >
                <span className="wrap-anywhere">{title}</span>
                <span className="text-sm text-muted-foreground">{processSubText(habit, count)}</span>
                {weekTarget > 0 && !isPaused && !processIsEnded(habit) && habit.startOn <= today && (
                  <span aria-hidden="true" className="mt-1 flex gap-1">
                    {Array.from({ length: weekTarget }, (_, index) => (
                      <span
                        key={index}
                        className={`h-2 flex-1 rounded-sm transition-colors ${index < count ? 'bg-primary' : 'bg-muted'}`}
                      />
                    ))}
                  </span>
                )}
              </Link>
              {!logDate && <ChevronRight aria-hidden="true" className="mr-3 shrink-0 self-center text-muted-foreground" />}
              {logDate && dailyAmount !== null && (
                <button
                  type="button"
                  aria-label={`${title} ${processAmountText(habit, log?.amount ?? 0)}, 직접 쓰기`}
                  onClick={() => setCounting(habit)}
                  className="min-w-14 max-w-28 shrink-0 px-3 text-right font-semibold tabular-nums underline decoration-muted-foreground/50 underline-offset-4 wrap-anywhere outline-ring focus-visible:outline-3"
                >
                  {processAmountText(habit, log?.amount ?? 0)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {counting && date && (
        <LogDialog
          habit={counting}
          date={date}
          onClose={() => setCounting(null)}
          onSave={(log) => {
            setCounting(null);
            onLog?.(counting, date, log);
          }}
        />
      )}
    </>
  );
};
