import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type Goal, processGoalRequest } from '@/goals/goal';
import { type Habit, processFrequencyText, processHabitRequest, processIsEnded } from '@/habits/habit';
import { LoadState } from '@/tasks/LoadState';
import { MAX_FOCUS_COUNT, processPlanRequest, type WeekPlan } from './plan';

type Props = { plan: WeekPlan; onClose: () => void; onSaved: (text: string) => void };

export const FocusDialog = ({ plan, onClose, onSaved }: Props) => {
  const [ids, setIds] = useState(() => plan.focuses.map(({ id }) => id));
  const [loaded, setLoaded] = useState<{ goals: Goal[]; habits: Habit[] } | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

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
        .map(({ id, title }) => ({ id, title, text: '' })),
    },
    {
      name: '꾸준히',
      options: (loaded?.habits ?? [])
        .filter((habit) => (!habit.isPaused && !processIsEnded(habit)) || ids.includes(habit.id))
        .map((habit) => ({ id: habit.id, title: habit.title, text: processFrequencyText(habit) })),
    },
  ].filter(({ options }) => options.length > 0);

  const handleSave = async () => {
    setIsSending(true);
    const response = await processPlanRequest('PUT', plan.startOn, { focusIds: ids });
    if (response?.ok) return onSaved(ids.length ? '집중할 목표를 정했어요.' : '집중할 목표를 비웠어요.');
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>집중할 목표 고르기</DialogTitle>
        <DialogDescription className="text-base">이 주에 먼저 챙길 것을 {MAX_FOCUS_COUNT}개까지 골라 주세요.</DialogDescription>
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
                    <label className={`flex min-h-14 items-center gap-3 px-3 py-2 ${isFull ? 'text-muted-foreground' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        checked={isPicked}
                        disabled={isFull}
                        onChange={() => setIds(isPicked ? ids.filter((item) => item !== id) : [...ids, id])}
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
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
        {groups.length > 0 && (
          <Button type="button" disabled={isSending} onClick={handleSave}>
            {ids.length}개로 정하기
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
};
