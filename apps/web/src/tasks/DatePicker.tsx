import { type KeyboardEvent, useId, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { ko } from 'react-day-picker/locale/ko';
import { FieldError } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  processAddDays,
  processCalendarDate,
  processDateText,
  processDateValue,
  processToday,
  processTypedDate,
  processWeekday,
  WEEKDAYS,
} from './task';

type Props = {
  name?: string;
  date: string | null;
  /** 쓰지 않을 때 보일 날짜. 없으면 오늘, 내일처럼 짧게 쓴다 */
  text?: string;
  /** 달력 위에서 바로 고를 날짜. 없으면 오늘, 내일, 다음 주 */
  shortcuts?: { label: string; value: string }[];
  canClear?: boolean;
  /** 꼭 필요한 날짜를 비운 채 저장을 눌렀다 */
  isMissing?: boolean;
  onChange: (date: string | null) => void;
  /** 쓰다 만 날짜가 있으면 true. 저장하면 전에 고른 날짜가 들어가므로 저장을 막아야 한다 */
  onTyping: (isTyping: boolean) => void;
};

export const DatePicker = ({ name = '날짜', date, text, shortcuts, canClear, isMissing, onChange, onTyping }: Props) => {
  const errorId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  /** 직접 쓰는 중인 글자. 쓰지 않을 때는 null */
  const [typed, setTyped] = useState<string | null>(null);
  const [isWrong, setIsWrong] = useState(false);
  const today = processToday();
  const tomorrow = processAddDays(today, 1);
  const nextWeek = processAddDays(date ?? today, 7);

  const processEnd = () => {
    setTyped(null);
    setIsWrong(false);
    onTyping(false);
  };

  const handlePick = (value: string | null) => {
    setIsOpen(false);
    processEnd();
    onChange(value);
  };

  const handleType = (value: string) => {
    const typedDate = processTypedDate(value);
    setTyped(value);
    setIsWrong(false);
    onTyping(!typedDate);
    if (typedDate) onChange(typedDate);
  };

  // 다 썼을 때 읽지 못한 날짜는 고칠 수 있게 그대로 두고 알려 준다
  const handleTypeEnd = () => {
    if (typed === null) return;
    if (!typed.trim()) {
      processEnd();
      if (canClear) onChange(null);
    } else if (processTypedDate(typed)) processEnd();
    else setIsWrong(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || typed === null) return;
    handleTypeEnd();
    event.currentTarget.select();
  };

  const processLabel = () => {
    if (!date) return '';
    if (text) return text;
    if (date === today) return '오늘';
    return date === tomorrow ? '내일' : processDateText(date);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <div className={`grid gap-1 ${text ? 'w-38' : 'w-42'}`}>
        <PopoverAnchor asChild>
          <div className="flex h-12 min-w-0 rounded-md border border-input bg-card has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50 has-aria-invalid:border-b-2 has-aria-invalid:border-b-destructive">
            <input
              aria-label={name}
              aria-invalid={isWrong || isMissing || undefined}
              aria-describedby={errorId}
              placeholder={isFocused ? '예: 261231' : name}
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              value={typed ?? (isFocused ? (date ?? '') : processLabel())}
              onChange={(event) => handleType(event.target.value)}
              onFocus={(event) => {
                const input = event.currentTarget;
                setIsFocused(true);
                // 바로 새로 쓸 수 있게, 숫자로 바뀐 날짜를 모두 선택한다
                requestAnimationFrame(() => input.select());
              }}
              // 이미 쓰고 있는 칸을 다시 눌러도 모두 선택한다. 끌어서 고른 글자는 그대로 둔다
              onClick={({ currentTarget: input }) =>
                requestAnimationFrame(() => {
                  if (input.selectionStart === input.selectionEnd) input.select();
                })
              }
              onBlur={() => {
                setIsFocused(false);
                handleTypeEnd();
              }}
              onKeyDown={handleKeyDown}
              className="min-w-0 flex-1 bg-transparent tabular-nums pl-3 outline-none placeholder:text-foreground focus:placeholder:text-muted-foreground"
            />
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-full w-11 shrink-0" aria-label={`${name} 달력 열기`}>
                <CalendarDays aria-hidden="true" className={date ? 'text-primary' : ''} />
              </Button>
            </PopoverTrigger>
          </div>
        </PopoverAnchor>
        <FieldError
          id={errorId}
          text={isWrong ? '날짜를 읽지 못했어요. 261231처럼 써 주세요.' : !!isMissing && '날짜를 입력해 주세요.'}
        />
      </div>
      <PopoverContent align="start" className="w-82 max-w-[calc(100vw-1rem)] pointer-fine:w-75">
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
