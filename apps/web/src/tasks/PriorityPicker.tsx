import { useState } from 'react';
import { Check, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PRIORITIES } from './task';

type Props = { priority: number | null; onChange: (priority: number | null) => void };

export const PriorityPicker = ({ priority, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const current = PRIORITIES.find(({ value }) => value === priority);

  const handlePick = (value: number | null) => {
    setIsOpen(false);
    onChange(value);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="px-3" aria-label={current ? `중요도, ${current.label}` : '중요도'}>
          <Flag aria-hidden="true" className={current && `${current.color} fill-current`} />
          {current?.label ?? '중요도'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-64">
        {PRIORITIES.map(({ value, label, text, color }) => (
          <Button
            key={value}
            type="button"
            variant="ghost"
            aria-pressed={value === priority}
            className="justify-start px-3"
            onClick={() => handlePick(value)}
          >
            <Flag aria-hidden="true" className={`${color} fill-current`} />
            {label} {text}
            {value === priority && <Check aria-hidden="true" className="ml-auto" />}
          </Button>
        ))}
        {priority && (
          <Button type="button" variant="ghost" className="justify-start px-3" onClick={() => handlePick(null)}>
            정하지 않음
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
};
