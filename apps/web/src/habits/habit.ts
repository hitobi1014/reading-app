import { processNumber, processValueText } from '@/goals/goal';
import { processPending, processRequest } from '@/offline';
import { processAddDays, processToday, processWeekday, WEEKDAYS } from '@/tasks/task';

export type HabitLog = { date: string; amount: number | null; note: string | null; isDone: boolean };

export type Habit = {
  id: string;
  title: string;
  /** 서재의 독서 기록으로 저절로 세는 습관. 직접 체크하거나 삭제할 수 없다 */
  isReading: boolean;
  startOn: string;
  /** 시작일부터 달력 날짜로 센 기간. 비어 있으면 계속한다 */
  durationDays: number | null;
  /** DAYS는 고른 요일마다, WEEKLY는 한 주에 며칠, INTERVAL은 며칠마다 */
  frequency: 'DAYS' | 'WEEKLY' | 'INTERVAL';
  /** 월요일이 1 */
  weekdays: number[];
  weeklyCount: number | null;
  intervalDays: number | null;
  /** 하루에 채울 양. 비어 있으면 한 번 체크로 끝난다 */
  dailyAmount: number | null;
  unit: string | null;
  /** 한 번 누를 때 더할 양 */
  step: number;
  /** 이 습관이 돕는 프로젝트 */
  goal: { id: string; title: string } | null;
  isPaused: boolean;
  /** 이번 주에 해야 하는 날의 수 */
  weekTarget: number;
  /** 주간 목표를 채운 주가 이어진 수 */
  streakWeeks: number;
  /** 시작한 뒤로 한 날의 수 */
  doneCount: number;
  /** 목록에서는 이번 주와 어제의 기록만, 습관 하나를 열면 모두 */
  logs: HabitLog[];
};

export const processDayCount = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

export const processEndOn = ({ startOn, durationDays }: Pick<Habit, 'startOn' | 'durationDays'>) =>
  durationDays && processAddDays(startOn, durationDays - 1);

export const processIsEnded = (habit: Habit) => {
  const endOn = processEndOn(habit);
  return !!endOn && endOn < processToday();
};

/** 시작일과 목표 일수 사이의 날인지 */
export const processIsActive = (habit: Habit, date: string) => {
  const endOn = processEndOn(habit);
  return habit.startOn <= date && (!endOn || date <= endOn);
};

/** 빈도로 보아 그날 할 차례인지. 주간은 어느 날이든 괜찮다 */
export const processIsDue = (habit: Habit, date: string) => {
  const { frequency, weekdays, intervalDays, startOn } = habit;
  if (!processIsActive(habit, date)) return false;
  if (frequency === 'DAYS') return weekdays.includes(processWeekday(date));
  return frequency === 'WEEKLY' || processDayCount(startOn, date) % intervalDays! === 0;
};

export const processLog = ({ logs }: Habit, date: string) => logs.find((log) => log.date === date);

/** 이번 주에 한 날의 수 */
export const processWeekCount = (habit: Habit) => {
  const today = processToday();
  const monday = processAddDays(today, 1 - processWeekday(today));
  return habit.logs.filter(({ date, isDone }) => isDone && date >= monday).length;
};

export const processFrequencyText = ({ frequency, weekdays, weeklyCount, intervalDays }: Habit) => {
  if (frequency === 'WEEKLY') return `주 ${weeklyCount}일`;
  if (frequency === 'INTERVAL') return `${intervalDays}일마다`;
  return weekdays.length === 7 ? '매일' : `매주 ${weekdays.map((day) => WEEKDAYS[day - 1]).join(', ')}`;
};

/** 0보다 큰 수만 받는다 */
export const processPositive = (text: string) => {
  const value = processNumber(text);
  return value && value > 0 ? value : null;
};

/** min부터 max까지의 정수만 받는다 */
export const processInteger = (text: string, min: number, max: number) => {
  const value = processPositive(text);
  return value && Number.isInteger(value) && value >= min && value <= max ? value : null;
};

/** 5/8잔 */
export const processAmountText = ({ dailyAmount, unit }: Habit, amount: number) =>
  `${processValueText(amount, null)}/${processValueText(dailyAmount!, unit)}`;

export const processHabitRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/habits${path}`, body);

/** 그날의 기록을 바꾼 습관. log가 없으면 기록을 지우고, note를 빼면 전에 쓴 메모를 그대로 둔다 */
export const processChangeLog = (habit: Habit, date: string, log?: { amount: number | null; note?: string | null }): Habit => {
  const before = processLog(habit, date);
  const others = habit.logs.filter((item) => item.date !== date);
  // 하루 목표를 바꾸기 전의 주라면 다를 수 있어, 저장한 뒤 서버가 판단한 값으로 바꾼다
  const isDone = !!log && (log.amount === null || habit.dailyAmount === null || log.amount >= habit.dailyAmount);
  return {
    ...habit,
    logs: log ? [...others, { date, amount: log.amount, note: log.note ?? before?.note ?? null, isDone }] : others,
    doneCount: habit.doneCount + Number(isDone) - Number(!!before?.isDone),
  };
};

/** 아직 서버에 보내지 못한 체크를 더한다 */
export const processPendingHabits = (habits: Habit[]) =>
  processPending().reduce((list, { method, url, body, error }) => {
    const [, id, date] = url.match(/^\/api\/habits\/([^/]+)\/logs\/(.+)$/) ?? [];
    if (!id || error) return list;
    const log = method === 'PUT' ? (body as { amount: number | null; note?: string | null }) : undefined;
    return list.map((habit) => (habit.id === id ? processChangeLog(habit, date, log) : habit));
  }, habits);
