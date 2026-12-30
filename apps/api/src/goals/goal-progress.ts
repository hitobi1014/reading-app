import type { Goal } from '../generated/prisma/client.js';
import { DAY } from '../tasks/task-date.js';

export const processPercent = (ratio: number) => Math.round(Math.min(1, Math.max(0, ratio)) * 100);

/** 하위 프로젝트 진행률의 평균. 완료한 것은 100%, 아직 잴 수 없는 것은 0%로 세고 그만둔 것은 뺀다 */
export const processSubgoalRatio = (children: { status: Goal['status']; percent: number | null }[]) => {
  const percents = children
    .filter(({ status }) => status !== 'DROPPED')
    .map(({ status, percent }) => (status === 'DONE' ? 100 : (percent ?? 0)));
  return percents.length ? percents.reduce((sum, percent) => sum + percent, 0) / percents.length / 100 : null;
};

/** 남은 분량을 남은 날로 나눈다. days일마다 amount만큼 하면 목표일까지 끝난다 */
export const processQuota = (remaining: number, days: number) => {
  if (remaining >= days) return { amount: Math.ceil(remaining / days), days: 1 };
  // 0.5kg처럼 1보다 적게 남으면 남은 날 동안 그만큼만 하면 된다
  const amount = Math.min(1, remaining);
  return { amount, days: Math.floor((days * amount) / remaining) };
};

/** 숫자로 재는 프로젝트의 목표일까지 할 분량. before는 어제까지의 값이라 오늘 기록해도 오늘 할 분량이 바뀌지 않는다 */
export const processNumberQuota = (
  { status, startOn, dueOn, startValue, targetValue }: Pick<Goal, 'status' | 'startOn' | 'dueOn' | 'startValue' | 'targetValue'>,
  before: number,
  current: number,
  today: Date,
) => {
  if (status !== 'ACTIVE' || today > dueOn || startValue === null || targetValue === null) return null;
  // 체중처럼 줄이는 목표는 방향을 뒤집어 센다
  const processRemaining = (value: number) =>
    Math.round((targetValue > startValue ? targetValue - value : value - targetValue) * 100) / 100;
  if (processRemaining(current) <= 0) return null;
  // 어제 목표를 넘겼다가 오늘 되돌아왔으면 지금 값으로 센다
  const remaining = processRemaining(before) > 0 ? processRemaining(before) : processRemaining(current);
  // 아직 시작하지 않았으면 시작일부터 나눈다
  return processQuota(remaining, (dueOn.getTime() - Math.max(today.getTime(), startOn.getTime())) / DAY + 1);
};

/**
 * 진행률과 잘 가고 있는지의 판단. 저장하지 않고 볼 때마다 계산한다.
 * ratio는 진행률을 잴 수 없으면 null, lastActivityOn은 이 목표로 마지막에 무언가 한 날
 */
export const processProgress = (
  { status, startOn, dueOn }: Pick<Goal, 'status' | 'startOn' | 'dueOn'>,
  ratio: number | null,
  lastActivityOn: Date | null,
  today: Date,
) => {
  const percent = ratio === null ? null : processPercent(ratio);
  const elapsedPercent = processPercent((today.getTime() - startOn.getTime()) / (dueOn.getTime() - startOn.getTime()));

  const processPace = () => {
    if (status !== 'ACTIVE') return null;
    if (today > dueOn) return 'OVERDUE';
    if (today.getTime() - startOn.getTime() < 7 * DAY) return 'EARLY';
    if (today.getTime() - Math.max(startOn.getTime(), lastActivityOn?.getTime() ?? 0) >= 14 * DAY) return 'STOPPED';
    if (percent === null) return null;
    // 화면에 보이는 두 숫자의 차이와 판단이 어긋나지 않게 반올림한 값으로 비교한다
    const gap = percent - elapsedPercent;
    if (gap >= -10) return 'ON_TRACK';
    return gap >= -25 ? 'LATE' : 'VERY_LATE';
  };

  return { percent, elapsedPercent, pace: processPace() };
};
