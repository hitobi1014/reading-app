import { useState } from 'react';
import { Check, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RepeatDialog } from './RepeatDialog';
import { processRepeatPresets, processRepeatText, processToday } from './task';

type Props = {
  repeatRule: string | null;
  date: string | null;
  onChange: (repeatRule: string | null) => void;
};

export const RepeatPicker = ({ repeatRule, date, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const start = date ?? processToday();
  const presets = processRepeatPresets(start);
  const isCustom = !!repeatRule && !presets.some(({ rule }) => rule === repeatRule);

  const handlePick = (value: string | null) => {
    setIsOpen(false);
    setIsCustomOpen(false);
    onChange(value);
  };

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="max-w-full px-3"
            aria-label={repeatRule ? `반복, ${processRepeatText(repeatRule)}` : '반복'}
          >
            <Repeat aria-hidden="true" className={repeatRule ? 'text-primary' : ''} />
            <span className="truncate">{repeatRule ? processRepeatText(repeatRule) : '반복'}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid w-64">
          {presets.map(({ rule, label }) => (
            <Button
              key={rule}
              type="button"
              variant="ghost"
              aria-pressed={rule === repeatRule}
              className="justify-start px-3 has-[>svg]:px-3"
              onClick={() => handlePick(rule)}
            >
              {label}
              {rule === repeatRule && <Check aria-hidden="true" className="ml-auto text-primary" />}
            </Button>
          ))}
          <div className="mt-2 grid border-t pt-2">
            <Button
              type="button"
              variant="ghost"
              aria-pressed={isCustom}
              className="justify-start px-3 has-[>svg]:px-3"
              onClick={() => {
                setIsOpen(false);
                setIsCustomOpen(true);
              }}
            >
              사용자 설정
              {isCustom && <Check aria-hidden="true" className="ml-auto text-primary" />}
            </Button>
            {repeatRule && (
              <Button type="button" variant="ghost" className="justify-start px-3 has-[>svg]:px-3" onClick={() => handlePick(null)}>
                반복 안 함
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {isCustomOpen && (
        <RepeatDialog repeatRule={repeatRule} date={start} onClose={() => setIsCustomOpen(false)} onSave={handlePick} />
      )}
    </>
  );
};
