import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { type Goal, processGoalRequest, processIsOpen, processLongDate } from './goal';

type Props = { parent: Goal; onSaved: (id: string) => void };

/** 이미 있는 프로젝트를 골라 하위로 넣는다 */
export const SubgoalConnect = ({ parent, onSaved }: Props) => {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const options = goals?.filter((goal) => goal.id !== parent.id && !goal.parent && processIsOpen(goal)) ?? [];

  const processLoad = async () => {
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleConnect = async () => {
    setIsSending(true);
    const response = await processGoalRequest('PATCH', `/${pickedId}`, { parentId: parent.id });
    if (response?.ok) return onSaved(pickedId!);
    setMessage('연결하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <>
      <LoadState name="프로젝트를" isLoaded={!!goals} isFailed={isFailed} onRetry={processLoad} />
      {goals && !options.length && (
        <p className="text-muted-foreground">연결할 프로젝트가 없어요. ‘새로 만들기’에서 추가해 주세요.</p>
      )}
      {options.length > 0 && (
        <>
          <fieldset className="divide-y rounded-md border bg-card">
            <legend className="sr-only">연결할 프로젝트</legend>
            {options.map(({ id, title, dueOn }) => {
              const hasChildren = goals!.some((goal) => goal.parent?.id === id);
              return (
                <label
                  key={id}
                  className={`flex min-h-16 items-center gap-3 px-3 py-2 ${hasChildren ? 'text-muted-foreground' : 'cursor-pointer'}`}
                >
                  <input
                    type="radio"
                    name="subgoal"
                    disabled={hasChildren}
                    checked={pickedId === id}
                    onChange={() => setPickedId(id)}
                    className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {title}
                    <span className="block text-sm text-muted-foreground">
                      {hasChildren ? '하위 프로젝트가 있어서 연결할 수 없어요' : `${processLongDate(dueOn)}까지`}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <p className="text-sm text-muted-foreground">할 일과 기록은 그대로 있어요. 연결은 언제든 풀 수 있어요.</p>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="button" disabled={isSending || !pickedId} onClick={handleConnect}>
            하위로 연결
          </Button>
        </>
      )}
    </>
  );
};
