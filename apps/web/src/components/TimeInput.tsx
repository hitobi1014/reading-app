import { useEffect, useId, useState } from 'react';
import { Clock } from 'lucide-react';
import { processNowTime } from '@/books/book';
import { FieldError } from './FieldError';
import { WHEEL_BAND_CLASS } from './option';
import { processClockText, processTypedTime } from './time';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './ui/popover';
import { Wheel } from './Wheel';

type Props = {
  /** 화면 낭독기가 읽을 이름 */
  name: string;
  /** 23:54. 비워 두었거나 시각이 아닌 글자를 쓰고 있으면 null */
  time: string | null;
  onChange: (time: string | null) => void;
  /** 읽을 수 없는 글자가 있으면 true. 시각 없이 저장되지 않게 저장을 막아야 한다 */
  onTyping?: (isTyping: boolean) => void;
  /** 칸에서 나오거나 고르는 창을 닫았을 때. 바꾸자마자 저장하는 화면에서 쓴다 */
  onEnd?: () => void;
};

const HALF_DAYS = ['AM', 'PM'].map((label) => ({ value: label, label }));
const HOURS = Array.from({ length: 12 }, (_, index) => ({ value: index, label: `${index || 12}시` }));
const MINUTES = Array.from({ length: 60 }, (_, index) => ({ value: index, label: `${String(index).padStart(2, '0')}분` }));

export const TimeInput = ({ name, time, onChange, onTyping, onEnd }: Props) => {
  const errorId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  /** 직접 쓰는 중인 글자. 쓰지 않을 때는 null */
  const [typed, setTyped] = useState<string | null>(null);
  const isWrong = !!typed?.trim() && !processTypedTime(typed);
  const [hour, minute] = (time ?? '00:00').split(':').map(Number);

  useEffect(() => {
    onTyping?.(isWrong);
    return () => onTyping?.(false);
  }, [isWrong]);

  const handleOpen = (isOpening: boolean) => {
    setIsOpen(isOpening);
    if (!isOpening) return onEnd?.();
    setTyped(null);
    // 휠의 가운데에 보이는 시각이 곧 고른 값이다
    if (!time) onChange(processNowTime());
  };

  const handlePick = (nextHour: number, nextMinute: number) =>
    onChange(`${String(nextHour).padStart(2, '0')}:${String(nextMinute).padStart(2, '0')}`);

  return (
    <Popover open={isOpen} onOpenChange={handleOpen}>
      <div className="grid w-42 content-start gap-1">
        <PopoverAnchor asChild>
          <div className="relative">
            <Input
              aria-label={name}
              aria-invalid={(isWrong && !isFocused) || undefined}
              aria-describedby={errorId}
              placeholder="예: 831"
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              value={typed ?? (time ? processClockText(time) : '')}
              onChange={(event) => {
                setTyped(event.target.value);
                onChange(processTypedTime(event.target.value));
              }}
              onFocus={(event) => {
                setIsFocused(true);
                event.target.select();
              }}
              onBlur={() => {
                setIsFocused(false);
                if (!isWrong) setTyped(null);
                onEnd?.();
              }}
              onKeyDown={(event) => event.key === 'Enter' && typed !== null && event.currentTarget.blur()}
              className="pr-12 tabular-nums"
            />
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 right-0 size-12" aria-label={`${name} 고르기`}>
                <Clock aria-hidden="true" className={time ? 'text-primary' : ''} />
              </Button>
            </PopoverTrigger>
          </div>
        </PopoverAnchor>
        <FieldError id={errorId} text={isWrong && !isFocused && '시각을 읽지 못했어요. 831이나 1632처럼 써 주세요.'} />
      </div>
      <PopoverContent align="start" className="w-64">
        <div className={WHEEL_BAND_CLASS}>
          <Wheel
            label="오전, 오후"
            options={HALF_DAYS}
            index={hour < 12 ? 0 : 1}
            onChange={(index) => handlePick((hour % 12) + index * 12, minute)}
          />
          <Wheel
            label="시"
            options={HOURS}
            index={hour % 12}
            onChange={(index) => handlePick(index + (hour < 12 ? 0 : 12), minute)}
          />
          <Wheel label="분" options={MINUTES} index={minute} onChange={(index) => handlePick(hour, index)} />
        </div>
      </PopoverContent>
    </Popover>
  );
};
