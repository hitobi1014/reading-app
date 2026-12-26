import { useState } from 'react';
import { type Habit, processWeekCount } from './habit';
import { HabitDialog } from './HabitDialog';

type Props = {
  habits: Habit[];
  /** 체크할 날. 없으면 체크 칸을 보이지 않는다 */
  date?: string;
  onCheck?: (habit: Habit, date: string, isDone: boolean) => void;
  onSaved: (text: string) => void;
};

export const HabitList = ({ habits, date, onCheck, onSaved }: Props) => {
  const [editing, setEditing] = useState<Habit | null>(null);

  return (
    <>
      <ul className="divide-y rounded-md border bg-card">
        {habits.map((habit) => {
          const { id, title, weeklyCount, dates } = habit;
          const count = processWeekCount(habit);
          return (
            <li key={id} className="flex">
              {date && (
                <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`${title} 체크`}
                    checked={dates.includes(date)}
                    onChange={(event) => onCheck?.(habit, date, event.target.checked)}
                    className="size-6 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                </label>
              )}
              <button
                type="button"
                onClick={() => setEditing(habit)}
                className={`grid min-h-14 min-w-0 flex-1 content-center gap-2 py-3 pr-4 text-left outline-ring focus-visible:outline-3 ${date ? '' : 'pl-4'}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">{title}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    <span className="sr-only">이번 주 </span>
                    {weeklyCount ? `${count}/${weeklyCount}회` : `${count}회`}
                  </span>
                  <span className="sr-only">수정</span>
                </span>
                {weeklyCount && (
                  <span aria-hidden="true" className="flex gap-1">
                    {Array.from({ length: weeklyCount }, (_, index) => (
                      <span
                        key={index}
                        className={`h-2 flex-1 rounded-sm transition-colors ${index < count ? 'bg-primary' : 'bg-muted'}`}
                      />
                    ))}
                  </span>
                )}
              </button>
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
    </>
  );
};
