import { processAddDays, processToday, processTypedDate, WEEKDAYS } from '@/tasks/task';
import { processMonday } from './plan';

const NEAR_DAYS: Record<string, number> = { 그저께: -2, 그제: -2, 어제: -1, 오늘: 0, 내일: 1, 모레: 2 };
const WEEKS: Record<string, number> = { 지난: -1, 저번: -1, 이번: 0, 다음: 1, 다다음: 2 };

/** 찾는 말이 날짜면 그 날들. 3월 2일처럼 해가 없으면 다가오는 날과 지난 날을 함께 준다. 날짜가 아니면 비어 있다 */
export const processFindDates = (text: string): string[] => {
  const today = processToday();
  const typed = processTypedDate(text);
  if (typed) return [typed];

  const word = text.replace(/\s/g, '');
  if (Object.hasOwn(NEAR_DAYS, word)) return [processAddDays(today, NEAR_DAYS[word])];

  const [, week, weekday] = word.match(/^(?:(지난|저번|이번|다음|다다음)주)?([월화수목금토일])요일$/) ?? [];
  if (weekday) {
    const date = processAddDays(processMonday(today), WEEKDAYS.indexOf(weekday) + (WEEKS[week] ?? 0) * 7);
    // 금요일이라고만 쓰면 다가오는 금요일이다
    return [week || date >= today ? date : processAddDays(date, 7)];
  }

  const [, month, day] = word.match(/^(\d{1,2})(?:월|[./-])(\d{1,2})일?$/) ?? [];
  if (!month) return [];
  const year = Number(today.slice(0, 4));
  // 2월 29일은 4년에 한 번 있고, 2100년처럼 한 번 건너뛰기도 한다
  const dates = Array.from({ length: 17 }, (_, index) => processTypedDate(`${year - 8 + index}-${month}-${day}`)).filter(
    (date) => date !== null,
  );
  return [dates.find((date) => date >= today), dates.findLast((date) => date < today)].filter((date) => date !== undefined);
};
