import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { ko } from 'react-day-picker/locale/ko';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { processAddDays, processDateText, processToday, processWeekday, WEEKDAYS } from './task';

type Props = {
  name?: string;
  date: string | null;
  /** 버튼에 보일 날짜. 없으면 오늘, 내일처럼 짧게 쓴다 */
  text?: string;
  /** 달력 위에서 바로 고를 날짜. 없으면 오늘, 내일, 다음 주 */
  shortcuts?: { label: string; value: string }[];
  canClear?: boolean;
  onChange: (date: string | null) => void;
};

// 달력은 기기 시간대의 Date를 쓴다. 날짜가 하루 밀리지 않게 연, 월, 일로 바꿔 주고받는다
const processCalendarDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const processDateValue = (date: Date) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export const DatePicker = ({ name = '날짜', date, text, shortcuts, canClear, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const today = processToday();
  const tomorrow = processAddDays(today, 1);
  const nextWeek = processAddDays(date ?? today, 7);

  const handlePick = (value: string | null) => {
    setIsOpen(false);
    onChange(value);
  };

  const processLabel = () => {
    if (!date) return name;
    if (text) return text;
    if (date === today) return '오늘';
    return date === tomorrow ? '내일' : processDateText(date);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="px-3" aria-label={date ? `${name}, ${processLabel()}` : name}>
          <CalendarDays aria-hidden="true" className={date ? 'text-primary' : ''} />
          {processLabel()}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-88 max-w-[calc(100vw-1rem)]">
        <div className="grid grid-cols-2 border-b pb-2">
          {(shortcuts ?? [
            { label: '오늘', value: today },
            { label: '내일', value: tomorrow },
            { label: `다음 주 ${WEEKDAYS[processWeekday(nextWeek) - 1]}요일`, value: nextWeek },
          ]).map(({ label, value }) => (
            <Button key={label} type="button" variant="ghost" className="justify-start px-3" onClick={() => handlePick(value)}>
              {label}
            </Button>
          ))}
          {canClear && (
            <Button type="button" variant="ghost" className="justify-start px-3" onClick={() => handlePick(null)}>
              날짜 없음
            </Button>
          )}
        </div>
        <Calendar
          mode="single"
          required
          locale={ko}
          weekStartsOn={1}
          today={processCalendarDate(today)}
          defaultMonth={processCalendarDate(date ?? today)}
          selected={date ? processCalendarDate(date) : undefined}
          onSelect={(value) => handlePick(processDateValue(value))}
          className="pt-2"
        />
      </PopoverContent>
    </Popover>
  );
};
