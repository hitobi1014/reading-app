import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Task } from './task';
import { TaskDialog } from './TaskDialog';

type Props = { defaultDate: string | null; defaultGoal?: Task['goal']; onSaved: (text: string) => void };

export const AddTaskButton = ({ defaultDate, defaultGoal, onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSaved = (text: string) => {
    setIsOpen(false);
    onSaved(text);
  };

  return (
    <>
      <Button type="button" onClick={() => setIsOpen(true)}>
        할 일 추가
      </Button>
      {isOpen && (
        <TaskDialog
          defaultDate={defaultDate}
          defaultGoal={defaultGoal}
          onClose={() => setIsOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
};
