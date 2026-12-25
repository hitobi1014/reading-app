import { Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { processDateText, processRepeatText, processToday, processWeekday, WEEKDAYS } from './task';

type Props = {
  repeatRule: string | null;
  date: string | null;
  onChange: (repeatRule: string | null) => void;
};

const FIELD = 'h-12 w-full rounded-md border border-input bg-card px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

export const RepeatPicker = ({ repeatRule, date, onChange }: Props) => {
  const [repeatType, repeatValue] = repeatRule?.split(':') ?? ['NONE'];

  const handleType = (type: string) => {
    const start = date ?? processToday();
    if (type === 'NONE') onChange(null);
    if (type === 'DAILY') onChange('DAILY');
    if (type === 'WEEKLY') onChange(`WEEKLY:${processWeekday(start)}`);
    if (type === 'MONTHLY') onChange(`MONTHLY:${new Date(start).getUTCDate()}`);
  };

  const handleWeekday = (weekday: string) => {
    const weekdays = repeatValue.split(',');
    const next = weekdays.includes(weekday) ? weekdays.filter((item) => item !== weekday) : [...weekdays, weekday].sort();
    // 요일은 하나 이상 골라야 한다
    if (next.length) onChange(`WEEKLY:${next.join(',')}`);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="max-w-full px-3">
          <Repeat aria-hidden="true" className={repeatRule ? 'text-primary' : ''} />
          <span className="truncate">{repeatRule ? processRepeatText(repeatRule) : '반복'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-88 max-w-[calc(100vw-1rem)] gap-2">
        <select aria-label="반복" value={repeatType} onChange={(event) => handleType(event.target.value)} className={FIELD}>
          <option value="NONE">반복 안 함</option>
          <option value="DAILY">매일</option>
          <option value="WEEKLY">매주</option>
          <option value="MONTHLY">매월</option>
        </select>
        {repeatType === 'WEEKLY' && (
          <fieldset className="grid grid-cols-7 gap-1">
            <legend className="sr-only">반복할 요일</legend>
            {WEEKDAYS.map((label, index) => (
              <label
                key={label}
                className="grid h-12 cursor-pointer place-items-center rounded-md border bg-card font-semibold outline-offset-2 outline-ring has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={repeatValue.split(',').includes(String(index + 1))}
                  onChange={() => handleWeekday(String(index + 1))}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {repeatType === 'MONTHLY' && (
          <select
            aria-label="반복할 날"
            value={repeatValue}
            onChange={(event) => onChange(`MONTHLY:${event.target.value}`)}
            className={FIELD}
          >
            {Array.from({ length: 31 }, (_, index) => (
              <option key={index} value={index + 1}>
                {index + 1}일
              </option>
            ))}
          </select>
        )}
        {repeatRule && date && (
          <p className="px-1 text-sm text-muted-foreground">
            첫 할 일은 {processDateText(date)}이고, 끝내면 다음 할 일이 생겨요.
            {repeatType === 'MONTHLY' && Number(repeatValue) > 28 && ' 그 달에 없는 날이면 마지막 날에 생겨요.'}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
};
