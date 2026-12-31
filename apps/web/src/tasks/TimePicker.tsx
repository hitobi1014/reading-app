import { useState } from 'react';
import { Clock, X } from 'lucide-react';
import { TimeInput } from '@/components/TimeInput';
import { Button } from '@/components/ui/button';

type Props = { time: string | null; onChange: (time: string | null) => void; onTyping: (isTyping: boolean) => void };

export const TimePicker = ({ time, onChange, onTyping }: Props) => {
  const [isOpen, setIsOpen] = useState(!!time);

  if (!isOpen) {
    return (
      <Button type="button" variant="outline" className="px-3" onClick={() => setIsOpen(true)}>
        <Clock aria-hidden="true" />
        시각
      </Button>
    );
  }
  return (
    <div role="group" aria-label="시각" className="flex">
      <TimeInput name="알릴 시각" time={time} onChange={onChange} onTyping={onTyping} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-12"
        aria-label="시각 지우기"
        onClick={() => {
          onChange(null);
          setIsOpen(false);
        }}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
};
