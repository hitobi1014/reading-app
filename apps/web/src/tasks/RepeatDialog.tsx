import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Wheel } from '@/components/Wheel';
import {
  processDateText,
  processRepeatRule,
  processRepeatStart,
  processRepeatText,
  processWeekday,
  REPEAT_UNITS,
  WEEKDAYS,
} from './task';

type Props = {
  repeatRule: string | null;
  date: string;
  onClose: () => void;
  onSave: (repeatRule: string) => void;
};

const CELL =
  'grid h-12 cursor-pointer place-items-center rounded-md tabular-nums outline-ring hover:bg-accent has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2';
// 휠에서 고른 값이 놓이는 가운데 줄
const BAND = 'relative flex before:absolute before:inset-x-0 before:top-18 before:h-9 before:rounded-md before:bg-secondary';

const UNITS = Object.entries(REPEAT_UNITS).map(([value, label]) => ({ value, label }));

const processNumbers = (count: number, unit = '') =>
  Array.from({ length: count }, (_, index) => ({ value: index + 1, label: `${index + 1}${unit}` }));

export const RepeatDialog = ({ repeatRule, date, onClose, onSave }: Props) => {
  const current = processRepeatRule(repeatRule ?? 'WEEKLY');
  const [, dateMonth, dateDay] = date.split('-').map(Number);
  const [savedDay, savedMonth] = current.value.split('-').map(Number).reverse();
  const isDaySaved = current.type === 'MONTHLY' || current.type === 'YEARLY';

  const [type, setType] = useState(current.type);
  const [interval, setInterval] = useState(current.interval);
  const [weekdays, setWeekdays] = useState(
    current.type === 'WEEKLY' && current.value ? current.value.split(',').map(Number) : [processWeekday(date)],
  );
  const [day, setDay] = useState(isDaySaved ? savedDay : dateDay);
  const [month, setMonth] = useState(savedMonth || dateMonth);

  // 2월 29일도 고를 수 있게 윤년으로 센다
  const lastDay = new Date(Date.UTC(2028, month, 0)).getUTCDate();

  const processRule = () => {
    const head = interval === 1 ? type : `${type}/${interval}`;
    if (type === 'DAILY') return head;
    if (type === 'WEEKLY') return `${head}:${weekdays.join(',')}`;
    return type === 'MONTHLY' ? `${head}:${day}` : `${head}:${month}-${Math.min(day, lastDay)}`;
  };
  const rule = processRule();

  const handleWeekday = (weekday: number) => {
    const next = weekdays.includes(weekday) ? weekdays.filter((item) => item !== weekday) : [...weekdays, weekday].sort();
    // 요일은 하나 이상 골라야 한다
    if (next.length) setWeekdays(next);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        className="sm:max-w-md"
        // 이 창에서 누른 저장 단축키가 뒤에 있는 할 일 창까지 저장하지 않게 한다
        onKeyDown={(event) => event.stopPropagation()}
      >
        <DialogTitle>반복 사용자 설정</DialogTitle>
        <div className={BAND}>
          <span className="relative grid w-16 place-items-center text-lg font-semibold">매</span>
          <Wheel
            label="반복 간격"
            options={processNumbers(99)}
            index={interval - 1}
            onChange={(index) => setInterval(index + 1)}
          />
          <Wheel
            label="반복 단위"
            options={UNITS}
            index={UNITS.findIndex(({ value }) => value === type)}
            onChange={(index) => setType(UNITS[index].value)}
          />
        </div>
        {type === 'WEEKLY' && (
          <fieldset className="grid grid-cols-7 gap-1">
            <legend className="sr-only">반복할 요일</legend>
            {WEEKDAYS.map((label, index) => (
              <label key={label} className={CELL}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={weekdays.includes(index + 1)}
                  onChange={() => handleWeekday(index + 1)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {type === 'MONTHLY' && (
          <fieldset className="grid grid-cols-7 gap-1">
            <legend className="sr-only">반복할 날</legend>
            {processNumbers(31).map(({ value }) => (
              <label key={value} className={CELL}>
                <input
                  type="radio"
                  name="repeat-day"
                  aria-label={`${value}일`}
                  className="sr-only"
                  checked={value === day}
                  onChange={() => setDay(value)}
                />
                {value}
              </label>
            ))}
          </fieldset>
        )}
        {type === 'YEARLY' && (
          <div className={BAND}>
            <Wheel
              label="반복할 월"
              options={processNumbers(12, '월')}
              index={month - 1}
              onChange={(index) => setMonth(index + 1)}
            />
            <Wheel
              label="반복할 일"
              options={processNumbers(31, '일')}
              index={Math.min(day, lastDay) - 1}
              onChange={(index) => setDay(index + 1)}
            />
          </div>
        )}
        <p aria-live="polite">
          <span className="block font-semibold">{processRepeatText(rule)} 반복</span>
          <span className="block text-sm text-muted-foreground">
            첫 할 일은 {processDateText(processRepeatStart(rule, date))}이에요.
            {type === 'MONTHLY' && day > 28 && ' 그 달에 없는 날이면 마지막 날에 생겨요.'}
          </span>
        </p>
        <Button type="button" onClick={() => onSave(rule)}>
          반복 정하기
        </Button>
      </DialogContent>
    </Dialog>
  );
};
