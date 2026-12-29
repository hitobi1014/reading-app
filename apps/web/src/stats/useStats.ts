import { useEffect, useState } from 'react';
import type { Book } from '@/books/book';

export type ReadingDay = {
  date: string;
  /** 쪽수로 바꾼 값 */
  pages: number;
  logs: { id: string; startValue: number; endValue: number; book: Pick<Book, 'id' | 'title' | 'progressUnit'> }[];
};

type Stats = {
  streak: { current: number; longest: number };
  /** 최근 53주에 읽은 날만. 오래된 날부터 */
  days: ReadingDay[];
  months: { month: string; bookCount: number; pages: number }[];
  /** 지금까지 완독한 책. 전에 기기에 저장해 둔 통계에는 없을 수 있다 */
  finishedBooks?: Pick<Book, 'genre' | 'rating'>[];
};

/** version이 바뀌면 다시 불러온다 */
export const useStats = (version = 0) => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/stats').catch(() => null);
    setIsFailed(!response?.ok);
    if (response?.ok) setStats(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, [version]);

  return { stats, isFailed, processLoad };
};
