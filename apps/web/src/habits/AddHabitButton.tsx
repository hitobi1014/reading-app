import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Habit } from './habit';
import { HabitDialog } from './HabitDialog';

type Props = { defaultGoal?: Habit['goal']; onSaved: (text: string) => void };

export const AddHabitButton = ({ defaultGoal, onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setIsOpen(true)}>
        습관 추가
      </Button>
      {isOpen && (
        <HabitDialog
          defaultGoal={defaultGoal}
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
