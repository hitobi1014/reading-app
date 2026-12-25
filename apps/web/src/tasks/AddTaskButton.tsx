import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TaskDialog } from './TaskDialog';

type Props = { defaultDate: string | null; onSaved: (text: string) => void };

export const AddTaskButton = ({ defaultDate, onSaved }: Props) => {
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
      {isOpen && <TaskDialog defaultDate={defaultDate} onClose={() => setIsOpen(false)} onSaved={handleSaved} />}
    </>
  );
};
