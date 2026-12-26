import { useEffect, useRef, useState } from 'react';
import type { NoticeContent } from '@/tasks/Notice';
import { processDateText, processToday } from '@/tasks/task';
import {
  type Habit,
  processAmountText,
  processHabitRequest,
  processLog,
  processWeekCount,
} from './habit';

/** id를 주면 그 습관 하나만 모든 기록과 함께 불러온다 */
export const useHabits = (setNotice: (notice: NoticeContent | null) => void, id?: string) => {
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  // 여러 개를 빠르게 체크할 때 마지막 요청의 결과만 반영한다
  const lastRequest = useRef(0);
  // 한 습관의 양을 빠르게 더할 때, 먼저 보낸 적은 양이 나중에 도착해 덮어쓰지 않게 차례로 보낸다
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processHabitRequest('GET', id && `/${id}`);
    const loaded: Habit[] | null = response?.ok ? [await response.json()].flat() : null;
    if (request !== lastRequest.current) return;
    setIsMissing(!!id && (response?.status === 404 || response?.status === 400));
    setIsFailed(!loaded);
    if (loaded) setHabits(loaded);
  };

  useEffect(() => {
    void processLoad();
    // 앱을 다시 열었을 때 날짜나 주가 바뀌었을 수 있다
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void processLoad();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, []);

  /** 그날의 기록을 바꾼다. amount는 한 양 전체, 한 번 체크로 끝나는 습관이면 null. note를 빼면 전에 쓴 메모를 그대로 둔다. log가 없으면 기록을 지운다 */
  const handleLog = async (habit: Habit, date: string, log?: { amount: number | null; note?: string | null }) => {
    const request = ++lastRequest.current;
    const before = processLog(habit, date);
    const others = habit.logs.filter((item) => item.date !== date);
    // 하루 목표를 바꾸기 전의 주라면 다를 수 있어, 저장한 뒤 서버가 판단한 값으로 바꾼다
    const isDone = !!log && (log.amount === null || habit.dailyAmount === null || log.amount >= habit.dailyAmount);
    const changed = {
      ...habit,
      logs: log ? [...others, { date, amount: log.amount, note: log.note ?? before?.note ?? null, isDone }] : others,
      doneCount: habit.doneCount + Number(isDone) - Number(!!before?.isDone),
    };
    setHabits((current) => current && current.map((item) => (item.id === habit.id ? changed : item)));

    const processText = () => {
      const count = processWeekCount(changed);
      if (count === changed.weekTarget && count > processWeekCount(habit)) return '이번 주 목표를 채웠어요.';
      if (!log?.amount || habit.dailyAmount === null) return '기록했어요.';
      return isDone
        ? '하루 목표를 채웠어요.'
        : `${processAmountText(habit, log.amount)} 했어요.`;
    };
    setNotice({
      text: `‘${habit.title}’ ${date === processToday() ? '' : `${processDateText(date)} `}${log ? processText() : '기록을 지웠어요.'}`,
      onUndo: () => handleLog(changed, date, before),
    });

    const path = `/${habit.id}/logs/${date}`;
    const sent = queue.current.then(() =>
      log ? processHabitRequest('PUT', path, { amount: log.amount, note: log.note }) : processHabitRequest('DELETE', path),
    );
    queue.current = sent;
    const response = await sent;
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && (log || response?.status !== 404)) {
      setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    }
    if (request === lastRequest.current) await processLoad();
  };

  return { habits, isFailed, isMissing, processLoad, handleLog };
};
