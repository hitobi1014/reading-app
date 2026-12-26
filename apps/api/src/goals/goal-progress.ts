import type { Goal } from '../generated/prisma/client.js';
import { DAY } from '../tasks/task-date.js';

export const processPercent = (ratio: number) => Math.round(Math.min(1, Math.max(0, ratio)) * 100);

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
