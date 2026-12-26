import { processNumber, processValueText } from '@/goals/goal';
import { processAddDays, processToday, processWeekday, WEEKDAYS } from '@/tasks/task';

export type HabitLog = { date: string; amount: number | null };

export type Habit = {
  id: string;
  title: string;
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
  /** 시작한 뒤로 한 날의 수 */
  doneCount: number;
  /** 이번 주와 어제의 기록 */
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

export const processIsDone = ({ dailyAmount }: Habit, log?: HabitLog) =>
  !!log && (log.amount === null || dailyAmount === null || log.amount >= dailyAmount);

const processWeek = () => {
  const today = processToday();
  const monday = processAddDays(today, 1 - processWeekday(today));
  return Array.from({ length: 7 }, (_, index) => processAddDays(monday, index));
};

/** 이번 주에 한 날의 수 */
export const processWeekCount = (habit: Habit) =>
  processWeek().filter((date) => processIsDone(habit, processLog(habit, date))).length;

/** 이번 주에 해야 하는 날의 수. 며칠마다 할 때는 주마다 다르다 */
export const processWeekTarget = (habit: Habit) => {
  if (habit.frequency === 'WEEKLY') return habit.weeklyCount!;
  if (habit.frequency === 'DAYS') return habit.weekdays.length;
  return processWeek().filter((date) => processIsDue(habit, date)).length;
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
  fetch(`/api/habits${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
