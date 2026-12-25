import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

const MAX_INTERVAL = 99;
const CELL =
  'grid h-12 cursor-pointer place-items-center rounded-md border bg-card outline-offset-2 outline-ring has-checked:border-primary has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:outline-3';

const processNumbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

export const RepeatDialog = ({ repeatRule, date, onClose, onSave }: Props) => {
  const current = processRepeatRule(repeatRule ?? 'WEEKLY');
  const [, dateMonth, dateDay] = date.split('-').map(Number);
  const [savedDay, savedMonth] = current.value.split('-').map(Number).reverse();
  const isDaySaved = current.type === 'MONTHLY' || current.type === 'YEARLY';

  const [type, setType] = useState(current.type);
  // 지우고 다시 쓸 수 있게 글자로 갖고 있다
  const [intervalText, setIntervalText] = useState(String(current.interval));
  const [weekdays, setWeekdays] = useState(
    current.type === 'WEEKLY' && current.value ? current.value.split(',').map(Number) : [processWeekday(date)],
  );
  const [day, setDay] = useState(isDaySaved ? savedDay : dateDay);
  const [month, setMonth] = useState(savedMonth || dateMonth);

  const interval = Math.max(1, Number(intervalText));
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
        <div className="flex items-center gap-2">
          <span className="font-semibold">매</span>
          <div className="flex rounded-md border border-input bg-card focus-within:ring-[3px] focus-within:ring-ring/50">
            <Button
              type="button"
              variant="ghost"
              className="size-12"
              size="icon"
              aria-label="간격 줄이기"
              disabled={interval <= 1}
              onClick={() => setIntervalText(String(interval - 1))}
            >
              <Minus aria-hidden="true" />
            </Button>
            <input
              aria-label="반복 간격"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={intervalText}
              onChange={(event) => setIntervalText(event.target.value.replace(/\D/g, ''))}
              onFocus={(event) => event.target.select()}
              onBlur={() => setIntervalText(String(interval))}
              className="h-12 w-10 bg-transparent text-center font-semibold outline-none"
            />
            <Button
              type="button"
              variant="ghost"
              className="size-12"
              size="icon"
              aria-label="간격 늘리기"
              disabled={interval >= MAX_INTERVAL}
              onClick={() => setIntervalText(String(interval + 1))}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger aria-label="반복 단위" className="min-w-0 flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(REPEAT_UNITS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {type === 'WEEKLY' && (
          <fieldset className="grid grid-cols-7 gap-1">
            <legend className="mb-2 text-sm text-muted-foreground">반복할 요일</legend>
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
            <legend className="mb-2 text-sm text-muted-foreground">반복할 날</legend>
            {processNumbers(31).map((value) => (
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
          <div className="grid grid-cols-2 gap-2">
            {[
              { name: '월', count: 12, value: month, onPick: setMonth },
              { name: '일', count: lastDay, value: Math.min(day, lastDay), onPick: setDay },
            ].map(({ name, count, value, onPick }) => (
              <Select key={name} value={String(value)} onValueChange={(picked) => onPick(Number(picked))}>
                <SelectTrigger aria-label={`반복할 ${name}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {processNumbers(count).map((number) => (
                    <SelectItem key={number} value={String(number)}>
                      {number}
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
          </div>
        )}
        <p aria-live="polite">
          <span className="block font-semibold">{processRepeatText(rule)} 반복</span>
          <span className="block text-sm text-muted-foreground">
            첫 할 일은 {processDateText(processRepeatStart(rule, date))}이고, 끝내면 다음 할 일이 생겨요.
            {type === 'MONTHLY' && day > 28 && ' 그 달에 없는 날이면 마지막 날에 생겨요.'}
          </span>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button type="button" onClick={() => onSave(rule)}>
            반복 정하기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
