import { useEffect, useRef, useState } from 'react';
import { Fold } from '@/components/Fold';
import { FoldButton } from '@/components/FoldButton';
import { Button } from '@/components/ui/button';
import { useFold } from '@/components/useFold';
import { LoadState } from './LoadState';
import { processDoneDay, processPastDayText, processPendingTasks, processTaskRequest, type Task } from './task';
import { TaskList } from './TaskList';

type Props = {
  /** 바뀔 때마다 끝낸 할 일도 새로 불러온다 */
  tasks: Task[];
  /** 이 태그를 붙인 것만 보여 준다 */
  tag: string | null;
  onCheck: (task: Task, isDone: boolean) => void;
  onSaved: (text: string) => void;
};

const PAGE_COUNT = 30;

/** 지금까지 끝낸 할 일을 끝낸 날끼리 묶어 최근 것부터 보여 준다 */
export const DoneTasks = ({ tasks, tag, onCheck, onSaved }: Props) => {
  const [done, setDone] = useState<{ count: number; tasks: Task[] } | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [limit, setLimit] = useState(PAGE_COUNT);
  const [isShown, setIsShown] = useFold('isDoneShown', false);
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processTaskRequest('GET', `/done?limit=${limit}${tag ? `&tag=${encodeURIComponent(tag)}` : ''}`);
    const loaded: { count: number; tasks: Task[] } | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsFailed(!loaded);
    if (loaded) setDone(loaded);
  };

  useEffect(() => {
    void processLoad();
  }, [tasks, limit, tag]);

  const days = new Map<string, Task[]>();
  // 인터넷이 없을 때 완료를 취소한 것은 바로 뺀다
  for (const task of processPendingTasks(done?.tasks ?? [], () => false)) {
    if (!task.doneAt) continue;
    const day = processDoneDay(task.doneAt);
    days.set(day, [...(days.get(day) ?? []), task]);
  }

  return (
    <section className="grid">
      <h2 className="grid">
        <FoldButton isOpen={isShown} onToggle={() => setIsShown(!isShown)}>
          <span className="text-xl font-bold text-foreground">완료한 할 일{!!done?.count && ` ${done.count}개`}</span>
        </FoldButton>
      </h2>
      <Fold isOpen={isShown}>
        <div className="grid min-w-0 gap-3 pt-3">
          <LoadState name="완료한 할 일을" isLoaded={!!done} isFailed={isFailed} onRetry={processLoad} />
          {done?.count === 0 && (
            <p className="text-muted-foreground">{tag ? '이 태그로 끝낸 할 일이 아직 없어요.' : '끝낸 할 일이 여기에 모여요.'}</p>
          )}
          {[...days].map(([day, dayTasks]) => (
            <div key={day} className="grid gap-2">
              <h3 className="text-base text-muted-foreground">{processPastDayText(day)}</h3>
              <TaskList tasks={dayTasks} isDoneDayHidden onCheck={onCheck} onSaved={onSaved} />
            </div>
          ))}
          {done && done.count > limit && (
            <Button type="button" variant="outline" onClick={() => setLimit(limit + PAGE_COUNT)}>
              이전에 끝낸 할 일 더 보기
            </Button>
          )}
        </div>
      </Fold>
    </section>
  );
};
