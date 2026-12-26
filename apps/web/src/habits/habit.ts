import { processAddDays, processToday, processWeekday } from '@/tasks/task';

export type Habit = {
  id: string;
  title: string;
  /** 1~7회. 정하지 않았으면 비어 있다 */
  weeklyCount: number | null;
  /** 이번 주와 어제에 한 날 */
  dates: string[];
};

/** 월요일부터 센 이번 주 횟수 */
export const processWeekCount = ({ dates }: Habit) => {
  const today = processToday();
  const monday = processAddDays(today, 1 - processWeekday(today));
  return dates.filter((date) => date >= monday).length;
};

export const processHabitRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/habits${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
