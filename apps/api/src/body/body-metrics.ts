/** 프로젝트의 재는 방식과 몸 기록의 칸을 잇는다 */
export const BODY_METRICS = {
  WEIGHT: { field: 'weight', unit: 'kg', max: 500 },
  MUSCLE: { field: 'muscle', unit: 'kg', max: 500 },
  FAT_PERCENT: { field: 'fatPercent', unit: '%', max: 100 },
  WAIST: { field: 'waist', unit: 'cm', max: 500 },
} as const;

export const processIsBodyMeasure = (value: unknown): value is keyof typeof BODY_METRICS =>
  typeof value === 'string' && Object.hasOwn(BODY_METRICS, value);
