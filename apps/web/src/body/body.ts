import type { Goal } from '@/goals/goal';

export type BodyField = 'weight' | 'muscle' | 'fatPercent' | 'waist';
export type BodyLog = { date: string } & Record<BodyField, number | null>;

export const BODY_METRICS: { measure: Goal['measure']; field: BodyField; label: string; unit: string }[] = [
  { measure: 'WEIGHT', field: 'weight', label: '체중', unit: 'kg' },
  { measure: 'MUSCLE', field: 'muscle', label: '골격근량', unit: 'kg' },
  { measure: 'FAT_PERCENT', field: 'fatPercent', label: '체지방률', unit: '%' },
  { measure: 'WAIST', field: 'waist', label: '허리둘레', unit: 'cm' },
];

export const processFatMass = ({ weight, fatPercent }: Pick<BodyLog, 'weight' | 'fatPercent'>) =>
  weight === null || fatPercent === null ? null : Math.round(weight * fatPercent) / 100;

export const processBodyRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/body${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
