import { useEffect, useState } from 'react';
import { processAddMonths, processLongDate } from '@/goals/goal';
import { processDayCount } from '@/habits/habit';
import { processRequest } from '@/offline';
import { processAddDays, processDateText, processToday } from '@/tasks/task';

export type Dday = {
  id: string;
  /** 다가오는 날, 매년 기념일, 이어 온 날, 끊은 날 */
  kind: 'UPCOMING' | 'YEARLY' | 'SINCE' | 'QUIT';
  title: string;
  /** 다가오는 날은 그날, 매년 기념일은 처음 기념한 날, 나머지는 세기 시작한 날 */
  date: string;
  /** 이어 온 날과 끊은 날의 이름 뒤에 붙일 말 */
  ending: keyof typeof ENDINGS | null;
  /** 이어 온 날의 첫날을 1일로 세는지 */
  isFromOne: boolean;
  /** 매년 기념일이 몇 주년인지 함께 보는지 */
  hasYears: boolean;
  isPinned: boolean;
  /** 끊은 날을 다시 시작하기 전까지 가장 오래 지킨 날의 수 */
  bestDays: number;
};

export const MAX_PINNED_COUNT = 3;

export const ENDINGS = { START: ' 시작한 지', TOGETHER: ' 함께한 지', DO: '한 지', QUIT: ' 끊은 지' };

export const KINDS = [
  { value: 'UPCOMING', label: '다가오는 날', examples: '시험, 여행, 마감', placeholder: '제주 여행', dateName: '날짜', endings: [] },
  {
    value: 'YEARLY',
    label: '매년 기념일',
    examples: '생일, 결혼기념일',
    placeholder: '결혼기념일',
    dateName: '처음 기념한 날',
    endings: [],
  },
  {
    value: 'SINCE',
    label: '이어 온 날',
    examples: '헬스, 연애, 입사',
    placeholder: '헬스',
    dateName: '시작한 날',
    endings: ['START', 'TOGETHER', 'DO'],
  },
  { value: 'QUIT', label: '끊은 날', examples: '담배, 술, 야식', placeholder: '담배', dateName: '끊은 날', endings: ['QUIT', 'DO'] },
] as const;

/** 1개월이 안 되면 21일, 넘으면 2개월 3일, 1년이 넘으면 3년 9개월 21일 */
const processSpanText = (from: string, to: string) => {
  let months = Math.floor(processDayCount(from, to) / 28);
  while (processAddMonths(from, months) > to) months -= 1;
  const days = processDayCount(processAddMonths(from, months), to);
  const parts = [
    { value: Math.floor(months / 12), unit: '년' },
    { value: months % 12, unit: '개월' },
    { value: days, unit: '일' },
  ];
  return (
    parts
      .filter(({ value }) => value)
      .map(({ value, unit }) => value + unit)
      .join(' ') || '0일'
  );
};

/** 먼 날은 해까지 쓴다 */
const processDayText = (date: string) =>
  processDayCount(processToday(), date) >= 365 ? processLongDate(date) : processDateText(date);

/** 며칠째인지. 다시 시작한 날이면 0이다 */
export const processCount = ({ date, isFromOne }: Pick<Dday, 'date' | 'isFromOne'>) =>
  processDayCount(date, processToday()) + Number(isFromOne);

/** 다음에 채울 100일 단위의 날 */
export const processNextHundred = (dday: Dday) => {
  const count = (Math.floor(processCount(dday) / 100) + 1) * 100;
  return { count, date: processAddDays(dday.date, count - Number(dday.isFromOne)) };
};

/** 화면에 보여 줄 말. phrase는 이름 줄, value는 크게, small은 작게 쓴다 */
export const processDdayText = (dday: Omit<Dday, 'id'>) => {
  const { kind, title, date, ending, isFromOne, hasYears, bestDays } = dday;
  const today = processToday();
  const years = Number(today.slice(0, 4)) - Number(date.slice(0, 4));

  if (kind === 'UPCOMING' || kind === 'YEARLY') {
    let day = date;
    let yearsText = '';
    if (kind === 'YEARLY') {
      const next = processAddMonths(date, years * 12) < today ? years + 1 : years;
      day = processAddMonths(date, next * 12);
      if (hasYears && next) yearsText = `${next}주년`;
    }
    const left = processDayCount(today, day);
    const dayText = processDayText(day);
    if (left < 0) return { phrase: title, value: `${processSpanText(day, today)} 지났어요`, small: `D+${-left}`, dayText, isSpecial: false };
    if (left > 0) {
      const small = [`D-${left.toLocaleString()}`, yearsText].filter(Boolean).join(', ');
      return { phrase: `${title}까지`, value: processSpanText(today, day), small, dayText, isSpecial: false };
    }
    const value = kind === 'UPCOMING' ? '드디어 오늘이에요!' : yearsText ? `오늘 ${yearsText}이에요` : '오늘이에요!';
    return { phrase: title, value, small: 'D-Day', dayText, isSpecial: true };
  }

  const phrase = title + ENDINGS[ending!];
  const dayText = `${processLongDate(date)}부터`;
  const count = processCount(dday);
  const span = processSpanText(isFromOne ? processAddDays(date, -1) : date, today);
  const verb = kind === 'QUIT' ? '지켰어요' : '채웠어요';
  if (years > 0 && processAddMonths(date, years * 12) === today)
    return { phrase, value: `${years}년을 ${verb}`, small: `+${count.toLocaleString()}일`, dayText, isSpecial: true };
  if (count > 0 && count % 100 === 0)
    return { phrase, value: `${count.toLocaleString()}일을 ${verb}`, small: span, dayText, isSpecial: true };
  // 1개월이 안 되면 크게 쓴 말이 이미 전체 일수다
  const total = span === `${count}일` ? '' : `+${count.toLocaleString()}일`;
  const small = bestDays > count ? `최고 기록 ${bestDays.toLocaleString()}일` : total;
  return { phrase, value: span, small, dayText, isSpecial: false };
};

export const processIsPast = ({ kind, date }: Dday) => kind === 'UPCOMING' && date < processToday();

export const processIsAhead = ({ kind }: Dday) => kind === 'UPCOMING' || kind === 'YEARLY';

/** 지난 것을 빼고, 다가오는 날은 가까운 것부터, 이어 온 날은 오래된 것부터 */
export const processSortDdays = (ddays: Dday[]) => {
  const today = processToday();
  const processNextDay = ({ kind, date }: Dday) => {
    if (kind === 'UPCOMING') return date;
    const day = today.slice(0, 4) + date.slice(4);
    return day < today ? Number(today.slice(0, 4)) + 1 + date.slice(4) : day;
  };
  const open = ddays.filter((dday) => !processIsPast(dday));
  return {
    ahead: open.filter(processIsAhead).toSorted((a, b) => processNextDay(a).localeCompare(processNextDay(b))),
    since: open.filter((dday) => !processIsAhead(dday)).toSorted((a, b) => a.date.localeCompare(b.date)),
    past: ddays.filter(processIsPast).toSorted((a, b) => b.date.localeCompare(a.date)),
  };
};

export const processIsPinned = (dday: Dday) => dday.isPinned && !processIsPast(dday);

export const processDdayRequest = (method: string, path = '', body?: object) => processRequest(method, `/api/ddays${path}`, body);

export const useDdays = () => {
  const [ddays, setDdays] = useState<Dday[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processDdayRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setDdays(await response.json());
  };

  useEffect(() => {
    void processLoad();
    // 앱을 다시 열었을 때 날짜가 바뀌었을 수 있다
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void processLoad();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, []);

  return { ddays, isFailed, processLoad };
};
