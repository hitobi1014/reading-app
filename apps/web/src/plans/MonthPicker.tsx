import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { processToday } from '@/tasks/task';

/** month는 2026-12 */
type Props = { month: string; onPick: (month: string) => void };

/** 지금 보는 달을 보여 주고, 누르면 먼 달로 바로 간다 */
export const MonthPicker = ({ month, onPick }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [year, setYear] = useState(0);

  const handlePick = (value: string) => {
    setIsOpen(false);
    onPick(value);
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(value) => {
        setIsOpen(value);
        setYear(Number(month.slice(0, 4)));
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" className="gap-1 px-2 font-bold tabular-nums has-[>svg]:px-2 aria-expanded:bg-accent">
          {month.slice(0, 4)}년 {Number(month.slice(5))}월
          <ChevronDown aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="연도와 달 고르기" className="grid w-80 gap-2 p-3">
        <div className="flex items-center justify-between">
          <Button type="button" variant="ghost" size="icon" className="size-12" aria-label="이전 해" onClick={() => setYear(year - 1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <strong aria-live="polite" className="tabular-nums">
            {year}년
          </strong>
          <Button type="button" variant="ghost" size="icon" className="size-12" aria-label="다음 해" onClick={() => setYear(year + 1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 12 }, (_, index) => {
            const value = `${year}-${String(index + 1).padStart(2, '0')}`;
            return (
              <Button
                key={value}
                type="button"
                variant={value === month ? 'default' : 'outline'}
                aria-current={value === month || undefined}
                className="px-0"
                onClick={() => handlePick(value)}
              >
                {index + 1}월
              </Button>
            );
          })}
        </div>
        <Button type="button" variant="ghost" className="text-primary" onClick={() => handlePick(processToday().slice(0, 7))}>
          이번 달로
        </Button>
      </PopoverContent>
    </Popover>
  );
};
