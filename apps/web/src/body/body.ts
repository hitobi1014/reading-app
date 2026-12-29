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
};

export const BODY_METRICS: Metric[] = [
  { measure: 'WEIGHT', field: 'weight', label: '체중', unit: 'kg' },
  { measure: 'MUSCLE', field: 'muscle', label: '골격근량', unit: 'kg', isMoreBetter: true },
  { measure: 'FAT_MASS', field: 'fatMass', label: '체지방량', unit: 'kg', isMoreBetter: false },
  { measure: 'FAT_PERCENT', field: 'fatPercent', label: '체지방률', unit: '%', isMoreBetter: false },
  { measure: 'WAIST', field: 'waist', label: '허리둘레', unit: 'cm', isMoreBetter: false },
];

type Purpose = {
  value: NonNullable<Goal['bodyPurpose']>;
  label: string;
  /** 목적을 고르면 진행률을 잴 수치로 먼저 권한다 */
  measure: Goal['measure'];
  core: BodyField[];
  related: BodyField[];
  /** 이 기간에 체중이 몇 % 변하면 알맞은지. 줄이는 목적이면 음수 */
  pace: { days: number; name: string; min: number; max: number; text: string };
  fastText: string;
  slowText: string;
};

export const BODY_PURPOSES: Purpose[] = [
  {
    value: 'CUT',
    label: '다이어트',
    measure: 'FAT_MASS',
    core: ['fatMass'],
    related: ['muscle', 'waist'],
    pace: { days: 7, name: '일주일', min: -1, max: -0.5, text: '일주일에 0.5~1% 감소' },
    fastText: '기준보다 빨리 빠지고 있어요. 근육이 함께 빠지지 않게 조금 더 먹어 보세요.',
    slowText: '기준만큼 빠지지 않고 있어요. 2주 넘게 이어지면 먹는 양을 조금 줄여 보세요.',
  },
  {
    value: 'LEAN',
    label: '린매스업',
    measure: 'MUSCLE',
    core: ['muscle'],
    related: ['fatMass', 'waist'],
    pace: { days: 30, name: '한 달', min: 0.5, max: 1, text: '한 달에 0.5~1% 증가' },
    fastText: '기준보다 빨리 늘고 있어요. 체지방량도 함께 느는지 살펴보세요.',
    slowText: '기준만큼 늘지 않고 있어요. 2주 넘게 이어지면 조금 더 먹어 보세요.',
  },
  {
    value: 'BULK',
    label: '벌크업',
    measure: 'WEIGHT',
    core: ['weight', 'muscle'],
    related: ['fatMass'],
    pace: { days: 7, name: '일주일', min: 0.25, max: 0.5, text: '일주일에 0.25~0.5% 증가' },
    fastText: '기준보다 빨리 늘고 있어요. 체지방량이 많이 늘었으면 먹는 양을 조금 줄여 보세요.',
    slowText: '기준만큼 늘지 않고 있어요. 2주 넘게 이어지면 조금 더 먹어 보세요.',
  },
];

const DAY = 24 * 60 * 60 * 1000;

const processRound = (value: number) => Math.round(value * 100) / 100;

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

export const processBodyRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/body${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
