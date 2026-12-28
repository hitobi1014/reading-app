import type { Dday } from '../generated/prisma/client.js';
import { DAY } from '../tasks/task-date.js';

// 2월 29일은 없는 해에 2월 28일로 한다
const processAnniversary = (date: Date, year: number) => {
  const lastDay = new Date(Date.UTC(year, date.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(year, date.getUTCMonth(), Math.min(date.getUTCDate(), lastDay));
};

/** 오늘 알릴 말. 다가오는 날과 기념일은 하루 전과 당일, 이어 온 날과 끊은 날은 100일마다와 해마다 알린다. 알릴 것이 없으면 null */
export const processDdayNews = ({ kind, date, isFromOne, hasYears }: Dday, today: Date) => {
  const processIsToday = (day: Date) => day.getTime() === processAnniversary(date, day.getUTCFullYear());
  const tomorrow = new Date(today.getTime() + DAY);
  const years = today.getUTCFullYear() - date.getUTCFullYear();

  if (kind === 'UPCOMING') {
    if (date.getTime() === today.getTime()) return '드디어 오늘이에요';
    return date.getTime() === tomorrow.getTime() ? '내일이에요' : null;
  }
  if (kind === 'YEARLY') {
    if (processIsToday(today)) return hasYears && years > 0 ? `오늘 ${years}주년이에요` : '오늘이에요';
    return processIsToday(tomorrow) ? '내일이에요' : null;
  }
  const verb = kind === 'QUIT' ? '지켰어요' : '채웠어요';
  const count = (today.getTime() - date.getTime()) / DAY + Number(isFromOne);
  if (years > 0 && processIsToday(today)) return `오늘로 ${years}년을 ${verb}`;
  return count > 0 && count % 100 === 0 ? `오늘로 ${count.toLocaleString('ko-KR')}일을 ${verb}` : null;
};
