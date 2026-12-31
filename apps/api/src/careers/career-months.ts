import { DAY } from '../tasks/task-date.js';

/** endOn이 비어 있으면 아직 끝나지 않은 기간이다 */
type Period = { startOn: Date; endOn: Date | null };

const processMonthIndex = (date: Date) => date.getUTCFullYear() * 12 + date.getUTCMonth();

/** 겹치거나 이어진 기간을 하나로 합쳐 몇 달인지 센다. 남은 날은 30일을 한 달로 치고, 한 달이 안 되면 버린다 */
export const processMonths = (periods: Period[], today: Date) => {
  // 마지막 날도 일한 날이라, 끝을 그다음 날로 잡는다
  const spans = periods
    .map(({ startOn, endOn }) => ({ start: startOn, end: new Date(Math.min((endOn ?? today).getTime(), today.getTime()) + DAY) }))
    .filter(({ start, end }) => start < end)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: typeof spans = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (!last || span.start > last.end) merged.push({ ...span });
    else if (span.end > last.end) last.end = span.end;
  }

  let months = 0;
  let days = 0;
  for (const { start, end } of merged) {
    const isShort = end.getUTCDate() < start.getUTCDate();
    months += processMonthIndex(end) - processMonthIndex(start) - (isShort ? 1 : 0);
    // 1월 31일부터 센 달의 남은 날은 그 전달의 길이로 센다
    const lastMonthDays = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0)).getUTCDate();
    days += isShort ? Math.max(lastMonthDays - start.getUTCDate(), 0) + end.getUTCDate() : end.getUTCDate() - start.getUTCDate();
  }
  return months + Math.floor(days / 30);
};
