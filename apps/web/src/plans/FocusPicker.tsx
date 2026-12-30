import { useEffect, useState } from 'react';
import { type Goal, processGoalName, processGoalRequest } from '@/goals/goal';
import { type Habit, processFrequencyText, processHabitRequest, processIsEnded } from '@/habits/habit';
import { LoadState } from '@/tasks/LoadState';
import { MAX_FOCUS_COUNT } from './plan';

type Props = { ids: string[]; onChange: (ids: string[]) => void };

/** 프로젝트와 습관을 불러와 집중할 목표를 고르게 한다 */
export const FocusPicker = ({ ids, onChange }: Props) => {
  const [loaded, setLoaded] = useState<{ goals: Goal[]; habits: Habit[] } | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const [goals, habits] = await Promise.all([processGoalRequest('GET'), processHabitRequest('GET')]);
    setIsFailed(!goals?.ok || !habits?.ok);
    if (goals?.ok && habits?.ok) setLoaded({ goals: await goals.json(), habits: await habits.json() });
  };

  useEffect(() => {
    void processLoad();
  }, []);

  // 이미 고른 것은 그 뒤에 쉬거나 끝났어도 뺄 수 있게 남긴다
  const groups = [
    {
      name: '프로젝트',
      options: (loaded?.goals ?? [])
        .filter(({ id, status }) => status === 'ACTIVE' || ids.includes(id))
        .map((goal) => ({ id: goal.id, title: processGoalName(goal), text: '' })),
    },
    {
      name: '꾸준히',
      options: (loaded?.habits ?? [])
        .filter((habit) => (!habit.isPaused && !processIsEnded(habit)) || ids.includes(habit.id))
        .map((habit) => ({ id: habit.id, title: habit.title, text: processFrequencyText(habit) })),
    },
  ].filter(({ options }) => options.length > 0);

  return (
    <>
      <LoadState name="목표를" isLoaded={!!loaded} isFailed={isFailed} onRetry={processLoad} />
      {loaded && !groups.length && (
        <p className="text-muted-foreground">진행 중인 프로젝트나 습관이 없어요. 목표 화면에서 먼저 추가해 주세요.</p>
      )}
      {groups.map(({ name, options }) => (
        <fieldset key={name} className="grid min-w-0 gap-2">
          <legend className="mb-2 font-semibold">{name}</legend>
          <ul className="divide-y rounded-md border bg-card">
            {options.map(({ id, title, text }) => {
              const isPicked = ids.includes(id);
              const isFull = !isPicked && ids.length >= MAX_FOCUS_COUNT;
              return (
                <li key={id}>
                  <label
                    className={`flex min-h-14 items-center gap-3 px-3 py-2 ${isFull ? 'text-muted-foreground' : 'cursor-pointer'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isPicked}
                      disabled={isFull}
                      onChange={() => onChange(isPicked ? ids.filter((item) => item !== id) : [...ids, id])}
                      className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                    />
                    <span className="min-w-0 wrap-anywhere">
                      {title}
                      {text && <span className="block text-sm text-muted-foreground">{text}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}
    </>
  );
};
