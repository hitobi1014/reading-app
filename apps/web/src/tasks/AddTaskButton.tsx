import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Task } from './task';
import { TaskDialog } from './TaskDialog';

type Props = {
  variant?: 'outline';
  /** 한 화면에 여러 개 있을 때 무엇을 추가하는지 구분할 이름 */
  name?: string;
  defaultDate: string | null;
  defaultGoal?: Task['goal'];
  defaultMilestone?: Task['milestone'];
  onSaved: (text: string) => void;
};

export const AddTaskButton = ({ variant, name, defaultDate, defaultGoal, defaultMilestone, onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSaved = (text: string) => {
    setIsOpen(false);
    onSaved(text);
  };

  return (
    <>
      <Button type="button" variant={variant} aria-label={name} onClick={() => setIsOpen(true)}>
        할 일 추가
      </Button>
      {isOpen && (
        <TaskDialog
          defaultDate={defaultDate}
          defaultGoal={defaultGoal}
          defaultMilestone={defaultMilestone}
          onClose={() => setIsOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
};
