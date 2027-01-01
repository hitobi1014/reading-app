import { processAddDays, processToday, processWeekday } from '@/tasks/task';
import type { ReadingDay } from './useStats';

const LEVEL_CLASSES = ['bg-foreground/8', 'bg-primary/25', 'bg-primary/50', 'bg-primary/75', 'bg-primary'];

type Props = {
  days: ReadingDay[];
  weekCount: number;
  pickedDate?: string;
  onPick?: (date: string) => void;
};

/** 한 열이 한 주이고 맨 위가 월요일이다. 읽은 쪽수가 많을수록 진하다 */
export const Grass = ({ days, weekCount, pickedDate, onPick }: Props) => {
  const today = processToday();
  const startOn = processAddDays(today, 1 - processWeekday(today) - (weekCount - 1) * 7);
  const pages = new Map(days.map((day) => [day.date, day.pages]));

  const processLevel = (date: string) => {
    const count = pages.get(date);
    if (count === undefined) return 0;
    return [20, 40, 80].filter((min) => count >= min).length + 1;
  };

  /** 오늘 칸만 움직인다. 통계를 열면 색이 들어오고, 홈에서는 기록해서 바뀔 때만 물든다 */
  const processTodayClass = (date: string) => {
    if (date !== today) return '';
    return onPick && pages.has(date) ? 'fill-in' : 'transition-colors duration-320';
  };

  return (
    <div aria-hidden="true" className="flex">
      {Array.from({ length: weekCount }, (_, week) => {
        const dates = Array.from({ length: 7 }, (_, day) => processAddDays(startOn, week * 7 + day));
        const firstDay = dates.find((date) => date.endsWith('-01'));
        return (
          <div key={week} className="min-w-4.5 flex-1">
            <span className="block h-5 w-0 text-xs whitespace-nowrap text-muted-foreground">
              {firstDay && firstDay <= today && `${Number(firstDay.slice(5, 7))}월`}
            </span>
            {dates.map((date) =>
              date > today ? null : (
                <span
                  key={date}
                  data-picked={date === pickedDate}
                  onClick={() => onPick?.(date)}
                  className={`block aspect-square p-px ${onPick ? 'cursor-pointer' : ''}`}
                >
                  <span
                    className={`block size-full rounded-[2px] ${LEVEL_CLASSES[processLevel(date)]} ${date === pickedDate ? 'outline-2 outline-foreground' : ''} ${processTodayClass(date)}`}
                  />
                </span>
              ),
            )}
          </div>
        );
      })}
    </div>
  );
};

export const GrassLegend = () => (
  <p aria-hidden="true" className="flex items-center gap-1 text-xs text-muted-foreground">
    적게
    {LEVEL_CLASSES.map((className) => (
      <span key={className} className={`size-4 rounded-[2px] ${className}`} />
    ))}
    많이
  </p>
);
