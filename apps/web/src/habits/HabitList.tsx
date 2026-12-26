import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { processLongDate, processValueText } from '@/goals/goal';
import { processToday } from '@/tasks/task';
import { AmountDialog } from './AmountDialog';
import {
  type Habit,
  processAmountText,
  processDayCount,
  processFrequencyText,
  processIsDone,
  processIsEnded,
  processLog,
  processWeekCount,
  processWeekTarget,
} from './habit';
import { HabitDialog } from './HabitDialog';

type Props = {
  habits: Habit[];
  /** 기록할 날. 없으면 체크 칸을 보이지 않는다 */
  date?: string;
  onLog?: (habit: Habit, date: string, log?: { amount: number | null }) => void;
  onSaved: (text: string) => void;
};

export const HabitList = ({ habits, date, onLog, onSaved }: Props) => {
  const [editing, setEditing] = useState<Habit | null>(null);
  const [counting, setCounting] = useState<Habit | null>(null);
  const today = processToday();

  const processSubText = (habit: Habit, count: number, target: number) => {
    const { startOn, durationDays, doneCount } = habit;
    if (processIsEnded(habit)) return `${durationDays}일 동안 ${doneCount}일 했어요`;
    if (startOn > today) return `${processFrequencyText(habit)}, ${processLongDate(startOn)}부터`;
    const week = target ? `이번 주 ${count}/${target}일` : `이번 주 ${count}일`;
    const period = durationDays ? `, ${durationDays}일 중 ${processDayCount(startOn, today) + 1}일째` : '';
    return `${processFrequencyText(habit)}, ${week}${period}`;
  };

  return (
    <>
      <ul className="divide-y rounded-md border bg-card">
        {habits.map((habit) => {
          const { id, title, dailyAmount, unit, step } = habit;
          const count = processWeekCount(habit);
          const target = processWeekTarget(habit);
          const log = date ? processLog(habit, date) : undefined;
          const isDone = processIsDone(habit, log);
          return (
            <li key={id} className="flex">
              {date && dailyAmount === null && (
                <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`${title} 체크`}
                    checked={isDone}
                    onChange={(event) => onLog?.(habit, date, event.target.checked ? { amount: null } : undefined)}
                    className="size-6 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                </label>
              )}
              {date && dailyAmount !== null && (
                <button
                  type="button"
                  aria-label={isDone ? `${title} 한 양 수정` : `${title} ${processValueText(step, unit)} 더하기`}
                  onClick={() =>
                    isDone
                      ? setCounting(habit)
                      : onLog?.(habit, date, { amount: Math.round(((log?.amount ?? 0) + step) * 100) / 100 })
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
              <button
                type="button"
                onClick={() => setEditing(habit)}
                className={`grid min-h-14 min-w-0 flex-1 content-center gap-1 py-3 pr-4 text-left outline-ring focus-visible:outline-3 ${date ? '' : 'pl-4'}`}
              >
                <span className="wrap-anywhere">{title}</span>
                <span className="text-sm text-muted-foreground">{processSubText(habit, count, target)}</span>
                <span className="sr-only">수정</span>
                {target > 0 && !processIsEnded(habit) && habit.startOn <= today && (
                  <span aria-hidden="true" className="mt-1 flex gap-1">
                    {Array.from({ length: target }, (_, index) => (
                      <span
                        key={index}
                        className={`h-2 flex-1 rounded-sm transition-colors ${index < count ? 'bg-primary' : 'bg-muted'}`}
                      />
                    ))}
                  </span>
                )}
              </button>
              {date && dailyAmount !== null && (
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
      {editing && (
        <HabitDialog
          habit={editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            onSaved(text);
          }}
        />
      )}
      {counting && date && (
        <AmountDialog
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
