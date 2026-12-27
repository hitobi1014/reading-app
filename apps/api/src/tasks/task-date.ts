import { BadRequestException } from '@nestjs/common';

/** 지금 서울의 시각. 21:05 */
export const processNowTime = () => new Date(Date.now() + SEOUL_OFFSET).toISOString().slice(11, 16);

export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DAY = 24 * 60 * 60 * 1000;
/** 서울의 하루가 시작하는 시각을 구할 때 날짜에서 뺀다 */
export const SEOUL_OFFSET = 9 * 60 * 60 * 1000;

const seoulFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

// DB의 날짜 열은 UTC 0시인 Date로 오간다. 서울의 오늘도 같은 모양으로 만든다
export const processToday = (now = new Date()) => new Date(seoulFormat.format(now));

/** 그 날이 든 주의 월요일 */
export const processWeekStart = (date: Date) => new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY);

/** 요청으로 받은 YYYY-MM-DD */
export const processDate = (value: unknown) => {
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value) : null;
  // 2월 30일은 3월 2일로 바뀌므로 다시 글자로 바꿔 비교한다
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('날짜가 올바르지 않습니다');
  }
  return date;
};

// 2주마다, 3개월마다처럼 건너뛸 때 몇 번째 주, 달, 해인지 비교할 번호
const processPeriod = (type: string, date: Date) => {
  const days = date.getTime() / DAY;
  if (type === 'DAILY') return days;
  // 1970년 1월 1일은 목요일이라 3을 더하면 한 주가 월요일에 시작한다
  if (type === 'WEEKLY') return Math.floor((days + 3) / 7);
  if (type === 'MONTHLY') return date.getUTCFullYear() * 12 + date.getUTCMonth();
  return date.getUTCFullYear();
};

const processIsRepeatDay = (type: string, value: string, date: Date) => {
  if (type === 'DAILY') return true;
  if (type === 'WEEKLY') return value.split(',').includes(String(date.getUTCDay() || 7));
  const [day, month] = value.split('-').map(Number).reverse();
  if (month && month !== date.getUTCMonth() + 1) return false;
  // 다음 달의 0일은 이번 달의 마지막 날이다. 31일처럼 그 달에 없는 날이면 마지막 날로 한다
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return date.getUTCDate() === Math.min(day, lastDay);
};

// date의 할 일을 끝냈을 때 반복 규칙에 맞는, date와 today보다 뒤의 첫 날짜
export const processNextDate = (repeatRule: string, date: Date, today: Date) => {
  const [head, value] = repeatRule.split(':');
  const [type, interval = '1'] = head.split('/');
  let next = date > today ? date : today;
  do {
    next = new Date(next.getTime() + DAY);
  } while (
    (processPeriod(type, next) - processPeriod(type, date)) % Number(interval) !== 0 ||
    !processIsRepeatDay(type, value, next)
  );
  return next;
};
