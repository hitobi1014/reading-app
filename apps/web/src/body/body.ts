import type { Goal } from '@/goals/goal';
import { processAddDays } from '@/tasks/task';

export type BodyField = 'weight' | 'muscle' | 'fatMass' | 'fatPercent' | 'waist';
/** 체지방량과 체지방률은 하나만 써도 체중이 있으면 서버가 나머지를 계산해 준다 */
export type BodyLog = { date: string } & Record<BodyField, number | null>;

type Metric = {
  measure: Goal['measure'];
  field: BodyField;
  label: string;
  unit: string;
  /** 늘면 좋은 수치인지. 체중은 목적에 따라 달라서 비워 둔다 */
  isMoreBetter?: boolean;
  /** 몸이 그대로여도 잴 때마다 생길 수 있는 차이. 이보다 작으면 변했다고 말하지 않는다 */
  noise: number;
};

export const BODY_METRICS: Metric[] = [
  { measure: 'WEIGHT', field: 'weight', label: '체중', unit: 'kg', noise: 0.5 },
  { measure: 'MUSCLE', field: 'muscle', label: '골격근량', unit: 'kg', isMoreBetter: true, noise: 0.5 },
  { measure: 'FAT_MASS', field: 'fatMass', label: '체지방량', unit: 'kg', isMoreBetter: false, noise: 0.5 },
  { measure: 'FAT_PERCENT', field: 'fatPercent', label: '체지방률', unit: '%', isMoreBetter: false, noise: 0.7 },
  { measure: 'WAIST', field: 'waist', label: '허리둘레', unit: 'cm', isMoreBetter: false, noise: 1 },
];

export type BodyPurpose = {
  value: NonNullable<Goal['bodyPurpose']>;
  label: string;
  /** 목적을 고르면 진행률을 잴 수치로 먼저 권한다 */
  measure: Goal['measure'];
  core: 'weight' | 'muscle' | 'fatMass';
  /** 핵심 수치를 바꾸는 동안 나빠지지 않는지 함께 볼 수치 */
  guard: 'muscle' | 'fatMass';
  /** 이 기간에 체중이 몇 % 변하면 알맞은지. 줄이는 목적이면 음수 */
  pace: { days: number; name: string; min: number; max: number; text: string };
};

export const BODY_PURPOSES: BodyPurpose[] = [
  {
    value: 'CUT',
    label: '다이어트',
    measure: 'FAT_MASS',
    core: 'fatMass',
    guard: 'muscle',
    pace: { days: 7, name: '일주일', min: -1, max: -0.5, text: '일주일에 0.5~1% 감소' },
  },
  {
    value: 'LEAN',
    label: '린매스업',
    measure: 'MUSCLE',
    core: 'muscle',
    guard: 'fatMass',
    pace: { days: 30, name: '한 달', min: 0.5, max: 1, text: '한 달에 0.5~1% 증가' },
  },
  {
    value: 'BULK',
    label: '벌크업',
    measure: 'WEIGHT',
    core: 'weight',
    guard: 'fatMass',
    pace: { days: 7, name: '일주일', min: 0.25, max: 0.5, text: '일주일에 0.25~0.5% 증가' },
  },
];

const DAY = 24 * 60 * 60 * 1000;

export const processRound = (value: number) => Math.round(value * 100) / 100;

export const processFatMass = (weight: number | null, fatPercent: number | null) =>
  weight === null || fatPercent === null ? null : Math.round((weight * fatPercent) / 10) / 10;

export const processFatPercent = (weight: number | null, fatMass: number | null) =>
  weight === null || fatMass === null ? null : Math.round((fatMass / weight) * 1000) / 10;

/**
 * 마지막으로 잰 날까지 7일의 평균 체중과, 그 앞 4주 안의 가장 오래된 7일에 견준 변화(%).
 * 하루하루의 수분 변화에 흔들리지 않게 평균끼리 비교하고, 일주일 넘게 떨어져 있지 않으면 change는 null
 */
export const processWeightTrend = (logs: BodyLog[], days: number) => {
  const weights = logs.flatMap(({ date, weight }) => (weight === null ? [] : [{ date, weight }]));
  if (!weights.length) return null;
  const processAverage = (items: typeof weights) => ({
    weight: items.reduce((sum, item) => sum + item.weight, 0) / items.length,
    time: items.reduce((sum, item) => sum + new Date(item.date).getTime(), 0) / items.length,
  });
  const weekAgo = processAddDays(weights[0].date, -7);
  const recent = processAverage(weights.filter(({ date }) => date > weekAgo));
  const earlier = weights.filter(({ date }) => date <= weekAgo && date > processAddDays(weekAgo, -28));
  const average = processRound(recent.weight);
  if (!earlier.length) return { average, change: null };
  const oldest = earlier[earlier.length - 1].date;
  const base = processAverage(earlier.filter(({ date }) => date < processAddDays(oldest, 7)));
  const gapDays = (recent.time - base.time) / DAY;
  return {
    average,
    change: gapDays < 7 ? null : processRound((recent.weight / base.weight - 1) * 100 * (days / gapDays)),
  };
};

/** 어떤 수치를 잰 값. 오래된 날부터 */
export type BodyPoint = { date: string; value: number };

export const processBodyPoints = (logs: BodyLog[], field: BodyField): BodyPoint[] =>
  logs.flatMap(({ date, [field]: value }) => (value === null ? [] : [{ date, value }])).reverse();

/**
 * 마지막 값과 견줄 약 4주 전의 기록. 직전 기록은 잴 때마다 생기는 차이에 흔들리고, 처음 기록은 요즘의 변화를 가린다.
 * 딱 4주 전에 재지 않았으면 가장 가까운 기록을 쓰고, 2주 넘게 떨어진 기록이 없으면 null
 */
export const processRecentChange = (points: BodyPoint[]) => {
  const last = points[points.length - 1];
  if (!last) return null;
  const candidates = points
    .map((point) => ({ ...point, days: (new Date(last.date).getTime() - new Date(point.date).getTime()) / DAY }))
    .filter(({ days }) => days >= 14);
  if (!candidates.length) return null;
  const base = candidates.reduce((nearest, point) => (Math.abs(point.days - 28) <= Math.abs(nearest.days - 28) ? point : nearest));
  return { date: base.date, weeks: Math.round(base.days / 7), change: processRound(last.value - base.value) };
};

export const processBodyRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/body${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
