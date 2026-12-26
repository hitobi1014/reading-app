import { useEffect, useState } from 'react';

type Level = {
  level: number;
  /** 화면에서 확인한 가장 높은 레벨 */
  seenLevel: number;
  xp: number;
  /** 지금 레벨이 시작하는 XP */
  startXp: number;
  /** 최고 레벨이면 null */
  nextXp: number | null;
  /** 이번 주 퀘스트 */
  quests: { key: 'READ_DAYS' | 'READ_PAGES' | 'NOTE'; value: number; target: number; xp: number }[];
  badges: BadgeProgress[];
};

export type BadgeProgress = {
  /** FIRST_NOTE, SCIENCE_10처럼 조건을 나타내는 이름 */
  key: string;
  value: number;
  target: number;
  earnedAt: string | null;
  isSeen: boolean;
};

/** deps의 값이 바뀌면 다시 불러온다 */
export const useLevel = (deps: unknown[] = []) => {
  const [level, setLevel] = useState<Level | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/level').catch(() => null);
    setIsFailed(!response?.ok);
    if (response?.ok) setLevel(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, deps);

  return { level, isFailed, processLoad };
};
