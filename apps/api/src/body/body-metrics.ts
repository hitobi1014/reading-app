/** 프로젝트의 재는 방식과 몸 기록의 칸을 잇는다 */
export const BODY_METRICS = {
  WEIGHT: { field: 'weight', unit: 'kg', max: 500 },
  MUSCLE: { field: 'muscle', unit: 'kg', max: 500 },
  FAT_MASS: { field: 'fatMass', unit: 'kg', max: 500 },
  FAT_PERCENT: { field: 'fatPercent', unit: '%', max: 100 },
  WAIST: { field: 'waist', unit: 'cm', max: 500 },
} as const;

type Fat = { weight: number | null; fatMass: number | null; fatPercent: number | null };

/** 체지방량과 체지방률 중 쓰지 않은 것을 체중으로 계산해 채운다 */
export const processFillFat = <T extends Fat>(log: T): T => {
  const { weight, fatMass, fatPercent } = log;
  if (weight === null) return log;
  return {
    ...log,
    // 인바디처럼 소수 첫째 자리까지
    fatMass: fatMass ?? (fatPercent === null ? null : Math.round((weight * fatPercent) / 10) / 10),
    fatPercent: fatPercent ?? (fatMass === null ? null : Math.round((fatMass / weight) * 1000) / 10),
  };
};

export const processIsBodyMeasure = (value: unknown): value is keyof typeof BODY_METRICS =>
  typeof value === 'string' && Object.hasOwn(BODY_METRICS, value);
