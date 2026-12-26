import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { HabitDialog } from './HabitDialog';

type Props = { onSaved: (text: string) => void };

export const AddHabitButton = ({ onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setIsOpen(true)}>
        습관 추가
      </Button>
      {isOpen && (
        <HabitDialog
          onClose={() => setIsOpen(false)}
          onSaved={(text) => {
            setIsOpen(false);
            onSaved(text);
          }}
        />
      )}
    </>
  );
};
