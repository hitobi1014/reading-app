import { useEffect, useRef, useState } from 'react';
import type { NoticeContent } from '@/tasks/Notice';
import { type Habit, processHabitRequest, processWeekCount } from './habit';

export const useHabits = (setNotice: (notice: NoticeContent | null) => void) => {
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  // 여러 개를 빠르게 체크할 때 마지막 요청의 결과만 반영한다
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processHabitRequest('GET');
    const loaded: Habit[] | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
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

  const handleCheck = async (habit: Habit, date: string, isDone: boolean) => {
    const request = ++lastRequest.current;
    const dates = habit.dates.filter((item) => item !== date);
    const changed = { ...habit, dates: isDone ? [...dates, date] : dates };
    setHabits((current) => current && current.map((item) => (item.id === habit.id ? changed : item)));

    const count = processWeekCount(changed);
    const isReached = count === habit.weeklyCount && count > processWeekCount(habit);
    const text = isReached ? `‘${habit.title}’ 이번 주 목표를 채웠어요.` : `‘${habit.title}’ 기록했어요.`;
    setNotice(isDone ? { text, onUndo: () => handleCheck(changed, date, false) } : null);

    const response = await processHabitRequest(isDone ? 'PUT' : 'DELETE', `/${habit.id}/logs/${date}`);
    // 다른 기기에서 이미 취소했어도 바라던 결과와 같다
    if (!response?.ok && (isDone || response?.status !== 404)) {
      setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    }
    if (request === lastRequest.current) await processLoad();
  };

  return { habits, isFailed, processLoad, handleCheck };
};
