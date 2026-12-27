import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Task } from './task';
import { TaskDialog } from './TaskDialog';

type Props = {
  /** 카드 안처럼 여러 번 되풀이되는 곳에서 눈에 덜 띄게 한다 */
  isSmall?: boolean;
  /** 화면을 열 때 창도 함께 연다 */
  isOpenAtFirst?: boolean;
  /** 한 화면에 여러 개 있을 때 무엇을 추가하는지 구분할 이름 */
  name?: string;
  defaultDate: string | null;
  defaultGoal?: Task['goal'];
  defaultMilestone?: Task['milestone'];
  onSaved: (text: string) => void;
};

export const AddTaskButton = ({
  isSmall = false,
  isOpenAtFirst = false,
  name,
  defaultDate,
  defaultGoal,
  defaultMilestone,
  onSaved,
}: Props) => {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);

  const handleSaved = (text: string) => {
    setIsOpen(false);
    onSaved(text);
  };

  return (
    <>
      <Button
        type="button"
        variant={isSmall ? 'ghost' : 'default'}
        className={isSmall ? 'text-primary' : ''}
        aria-label={name}
        onClick={() => setIsOpen(true)}
      >
        {isSmall && <Plus aria-hidden="true" />}할 일 추가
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
