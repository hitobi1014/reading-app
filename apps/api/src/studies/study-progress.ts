import type { Study, StudyLog } from '../generated/prisma/client.js';
import { processPercent, processProgress as processGoalProgress } from '../goals/goal-progress.js';
import { DAY } from '../tasks/task-date.js';

/** 저장하지 않고 기록에서 매번 계산한다. 같은 구간을 다시 공부해도 한 번만 센다 */
export const processProgress = (total: number | null, logs: Pick<StudyLog, 'date' | 'startValue' | 'endValue'>[]) => {
  let doneCount = 0;
  let position = 0;
  for (const { startValue, endValue } of logs.toSorted((a, b) => (a.startValue ?? 0) - (b.startValue ?? 0))) {
    if (startValue === null || endValue === null || endValue <= position) continue;
    doneCount += endValue - Math.max(startValue - 1, position);
    position = endValue;
  }
  const days = logs.map(({ date }) => date.toISOString().slice(0, 10)).sort();
  return {
    doneCount,
    /** 가장 멀리 한 곳. 다음 기록은 그다음 번호에서 시작한다 */
    position,
    percent: total && processPercent(doneCount / total),
    dayCount: new Set(days).size,
    lastLogOn: days.at(-1) ?? null,
  };
};

/** 목표일까지 할 분량과 잘 가고 있는지의 판단. 판단은 프로젝트와 같은 기준이다 */
export const processSchedule = (
  { status, total, startOn, dueOn, logs }: Pick<Study, 'status' | 'total' | 'startOn' | 'dueOn'> & { logs: StudyLog[] },
  today: Date,
) => {
  if (status !== 'ACTIVE' || !startOn || !dueOn) return { pace: null, quota: null };
  const { doneCount, lastLogOn } = processProgress(total, logs);
  const { pace } = processGoalProgress(
    { status, startOn, dueOn },
    total && doneCount / total,
    lastLogOn ? new Date(lastLogOn) : null,
    today,
  );
  if (pace === 'OVERDUE' || !total) return { pace: pace === 'OVERDUE' ? pace : null, quota: null };
  if (doneCount >= total) return { pace, quota: null };

  // 오늘 기록을 남겨도 오늘 할 분량이 다시 바뀌지 않게 어제까지의 기록으로 센다
  const before = processProgress(
    total,
    logs.filter(({ date }) => date < today),
  );
  const remaining = total - before.doneCount;
  const days = (dueOn.getTime() - today.getTime()) / DAY + 1;
  // days일마다 amount만큼 하면 목표일까지 끝난다
  const quota =
    remaining >= days ? { amount: Math.ceil(remaining / days), days: 1 } : { amount: 1, days: Math.floor(days / remaining) };
  return { pace, quota };
};

/** 연결한 공부 진행률의 평균. 끝낸 것은 100%로 세고, 그만둔 것과 전체 분량이 없는 것은 뺀다 */
export const processStudyRatio = (studies: { status: Study['status']; percent: number | null }[]) => {
  const percents = studies
    .filter(({ status }) => status !== 'DROPPED')
    .flatMap(({ status, percent }) => (status === 'DONE' ? 100 : (percent ?? [])));
  return percents.length ? percents.reduce((sum, percent) => sum + percent, 0) / percents.length / 100 : null;
};
