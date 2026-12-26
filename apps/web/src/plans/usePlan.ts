import { useEffect, useRef, useState } from 'react';
import { processAddMonths } from '@/goals/goal';
import { processAddDays, processPendingTasks } from '@/tasks/task';
import { type CalendarPlan, type MonthPlan, processPlanRequest, type WeekPlan, type YearPlan } from './plan';

type Plans = { week: WeekPlan; month: MonthPlan; year: YearPlan; calendar: CalendarPlan };

/** changes가 바뀌면 다시 불러온다 */
export const usePlan = <Period extends keyof Plans>(period: Period, startOn: string, changes: unknown[] = []) => {
  const [plan, setPlan] = useState<Plans[Period] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  // 주나 달, 해를 빠르게 넘기거나 여러 개를 체크할 때 마지막 요청의 결과만 반영한다
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processPlanRequest('GET', `${period}/${startOn}`);
    const loaded: Plans[Period] | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsFailed(!loaded);
    if (loaded && 'tasks' in loaded) {
      // 캘린더에는 앞뒤 달의 날도 며칠 보이지만, 그날 추가한 할 일은 연결된 뒤에 나온다
      const endOn = period === 'week' ? processAddDays(startOn, 7) : processAddMonths(startOn, 1);
      loaded.tasks = processPendingTasks(loaded.tasks, ({ date }) => !!date && date >= startOn && date < endOn);
    }
    if (loaded) setPlan(loaded);
  };

  useEffect(() => {
    void processLoad();
    // 앱을 다시 열었을 때 다른 기기에서 고쳤을 수 있다
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void processLoad();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [startOn, ...changes]);

  // 다른 때로 넘긴 직후에는 전에 보던 것을 보여 주지 않는다
  return { plan: plan?.startOn === startOn ? plan : null, setPlan, isFailed, lastRequest, processLoad };
};
