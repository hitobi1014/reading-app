import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Flag, GripVertical, Target } from 'lucide-react';
import {
  PRIORITIES,
  processDateText,
  processDoneDay,
  processFirstLine,
  processPastDayText,
  processRepeatText,
  type Task,
} from './task';

type Props = {
  task: Task;
  hasDate?: boolean;
  isGoalHidden?: boolean;
  isDoneDayHidden?: boolean;
  canMove: boolean;
  onCheck: (task: Task, isDone: boolean) => void;
  onEdit: () => void;
};

export const TaskRow = ({ task, hasDate, isGoalHidden, isDoneDayHidden, canMove, onCheck, onEdit }: Props) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canMove,
    attributes: { roleDescription: '옮길 수 있는 할 일' },
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex bg-card ${isDragging ? 'relative z-10 shadow-md' : ''}`}
    >
      <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          aria-label={`${task.title} 끝내기`}
          checked={!!task.doneAt}
          onChange={(event) => onCheck(task, event.target.checked)}
          className="size-6 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
        />
      </label>
      <button
        type="button"
        aria-label={`${task.title} 수정`}
        onClick={onEdit}
        className="min-h-14 min-w-0 flex-1 py-2 pr-4 text-left outline-ring focus-visible:outline-3"
      >
        <span className={`block wrap-anywhere ${task.doneAt ? 'text-muted-foreground line-through' : ''}`}>{task.title}</span>
        {task.description && (
          <span className="block truncate text-sm text-muted-foreground">{processFirstLine(task.description)}</span>
        )}
        <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground empty:hidden">
          {PRIORITIES.filter(({ value }) => value === task.priority).map(({ label, color }) => (
            <span key={label} className={`flex items-center gap-1 font-semibold ${color}`}>
              <Flag aria-hidden="true" className="size-3.5 fill-current" />
              {label}
            </span>
          ))}
          {hasDate && task.date && <span>{processDateText(task.date)}</span>}
          {!isDoneDayHidden && task.doneAt && <span>{processPastDayText(processDoneDay(task.doneAt))} 완료</span>}
          {task.repeatRule && <span>{processRepeatText(task.repeatRule)} 반복</span>}
          {!isGoalHidden && task.goal && (
            <span className="flex min-w-0 items-center gap-1">
              <Target aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{task.goal.title}</span>
            </span>
          )}
          {task.tags.slice(0, 3).map((name) => (
            <span key={name} className="wrap-anywhere">
              #{name}
            </span>
          ))}
          {task.tags.length > 3 && <span>+{task.tags.length - 3}</span>}
        </span>
      </button>
      {canMove && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`${task.title} 순서 바꾸기`}
          // 폰에서 손잡이를 끌 때 화면이 함께 스크롤되지 않게 한다
          className="grid w-12 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground outline-ring focus-visible:outline-3 active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-5" />
        </button>
      )}
    </li>
  );
};
