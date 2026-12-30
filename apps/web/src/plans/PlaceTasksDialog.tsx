import { useEffect, useState } from 'react';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { processGoalName } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { processDateText, processTaskRequest, processWeekday, type Task, WEEKDAYS } from '@/tasks/task';

type Props = {
  /** 놓을 수 있는 날 */
  days: string[];
  onClose: () => void;
  onSaved: (text: string) => void;
};

/** 날짜가 없는 할 일을 골라 요일에 놓는다 */
export const PlaceTasksDialog = ({ days, onClose, onSaved }: Props) => {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [date, setDate] = useState(days[0]);
  const [isSending, setIsSending] = useState(false);

  const processLoad = async () => {
    const response = await processTaskRequest('GET');
    setIsFailed(!response?.ok);
    if (!response?.ok) return;
    const loaded: Task[] = await response.json();
    setTasks(loaded.filter((task) => !task.date && !task.doneAt));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handlePlace = async () => {
    setIsSending(true);
    const responses = await Promise.all(ids.map((id) => processTaskRequest('PATCH', `/${id}`, { date })));
    const failedCount = responses.filter((response) => !response?.ok).length;
    onSaved(
      failedCount
        ? `${failedCount}개는 놓지 못했어요. 연결을 확인하고 다시 해 주세요.`
        : `${ids.length}개를 ${processDateText(date)}에 놓았어요.`,
    );
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>보관함에서 가져오기</DialogTitle>
        <DialogDescription className="text-base">날짜가 없는 할 일을 골라 요일에 놓아요.</DialogDescription>
        <LoadState isLoaded={!!tasks} isFailed={isFailed} onRetry={processLoad} />
        {tasks?.length === 0 && (
          <p className="text-muted-foreground">보관함이 비어 있어요. 요일 옆의 더하기로 할 일을 바로 추가할 수 있어요.</p>
        )}
        {!!tasks?.length && (
          <>
            <ul className="divide-y rounded-md border bg-card">
              {tasks.map(({ id, title, goal }) => (
                <li key={id}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={ids.includes(id)}
                      onChange={() => setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])}
                      className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                    />
                    <span className="min-w-0 wrap-anywhere">
                      {title}
                      {goal && <span className="block text-sm text-muted-foreground">{processGoalName(goal)}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <fieldset className="grid grid-cols-7 gap-1">
              <legend className="mb-2 font-semibold">놓을 요일</legend>
              {days.map((day) => (
                <label key={day} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="place-day"
                    aria-label={processDateText(day)}
                    className="sr-only"
                    checked={date === day}
                    onChange={() => setDate(day)}
                  />
                  {WEEKDAYS[processWeekday(day) - 1]}
                </label>
              ))}
            </fieldset>
            <Button type="button" disabled={isSending || !ids.length} onClick={handlePlace}>
              {ids.length}개 {processDateText(date)}에 놓기
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
