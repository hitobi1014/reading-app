import { processAddDays, processToday, processWeekday, type Task } from '@/tasks/task';

export type Focus = {
  id: string;
  type: 'GOAL' | 'HABIT';
  title: string;
  /** 그 주에 날짜를 정해 둔 할 일. 습관이면 0 */
  taskCount: number;
  doneCount: number;
  /** 프로젝트에 연결한 습관, 습관이면 그 습관 하나 */
  habits: { id: string; title: string; target: number; count: number }[];
};

export type WeekPlan = { startOn: string; focuses: Focus[]; tasks: Task[] };

export const MAX_FOCUS_COUNT = 3;

export const processMonday = (date: string) => processAddDays(date, 1 - processWeekday(date));

export const processThisWeek = () => processMonday(processToday());

export const processPlanRequest = (method: string, startOn: string, body?: object) =>
  fetch(`/api/plans/week/${startOn}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
