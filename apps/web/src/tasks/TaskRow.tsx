import { type ComponentProps, useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, Clock, Flag, GripVertical, Target } from 'lucide-react';
import { Fold } from '@/components/Fold';
import { MotionRow } from '@/components/MotionRow';
import { GoalName } from '@/goals/GoalName';
import {
  MANY_POSTPONES,
  PRIORITIES,
  processDateText,
  processDoneDay,
  processFirstLine,
  processPastDayText,
  processRepeatText,
  processTaskRequest,
  processTimeText,
  type ChecklistItem,
  type Task,
} from './task';

type Props = Pick<ComponentProps<typeof MotionRow>, 'motion' | 'onLeft'> & {
  task: Task;
  hasDate?: boolean;
  isGoalHidden?: boolean;
  isDoneDayHidden?: boolean;
  canMove: boolean;
  onCheck: (task: Task, isDone: boolean) => void;
  onEdit: () => void;
  /** 체크리스트를 바꾼 뒤에 부른다 */
  onSaved: (text: string) => void;
};

export const TaskRow = ({ task, hasDate, isGoalHidden, isDoneDayHidden, motion, onLeft, canMove, onCheck, onEdit, onSaved }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  /** 저장하는 동안 미리 보여 줄 체크리스트 */
  const [saving, setSaving] = useState<ChecklistItem[] | null>(null);
  const checklist = saving ?? task.checklist ?? [];
  const doneCount = checklist.filter(({ isDone }) => isDone).length;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canMove,
    attributes: { roleDescription: '옮길 수 있는 할 일' },
  });

  const handleItem = async (index: number) => {
    const items = checklist.map((item, itemIndex) => (itemIndex === index ? { ...item, isDone: !item.isDone } : item));
    setSaving(items);
    const response = await processTaskRequest('PATCH', `/${task.id}`, { checklist: items });
    onSaved(
      response?.ok
        ? `‘${task.title}’ ${items.length}개 중 ${items.filter(({ isDone }) => isDone).length}개 끝냈어요.`
        : '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.',
    );
    if (!response?.ok) setSaving(null);
  };

  // 저장한 값을 다시 불러오면 그 값을 보여 준다
  useEffect(() => setSaving(null), [task.checklist]);

  return (
    <MotionRow
      ref={setNodeRef}
      motion={motion}
      onLeft={onLeft}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: [transition, 'scale 150ms', 'box-shadow 150ms'].filter(Boolean).join(', '),
      }}
      className={`bg-card ${isDragging ? 'relative z-10 shadow-md motion-safe:scale-102' : ''}`}
    >
      <div className="flex">
        <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
          <input
            type="checkbox"
            aria-label={`${task.title} 끝내기`}
            checked={!!task.doneAt}
            onChange={(event) => onCheck(task, event.target.checked)}
            className="size-6 cursor-pointer"
          />
        </label>
        <button
          type="button"
          aria-label={`${task.title} 수정`}
          onClick={onEdit}
          className="min-h-14 min-w-0 flex-1 py-2 pr-4 text-left outline-ring focus-visible:outline-3"
        >
          <span className="line-clamp-2 wrap-anywhere">
            <span data-done={!!task.doneAt} className="strike">
              {task.title}
            </span>
          </span>
          {/* truncate는 줄을 바꾸지 않아 글자 길이만큼 화면을 넓힌다 */}
          {task.description && (
            <span className="line-clamp-1 break-all text-sm text-muted-foreground">{processFirstLine(task.description)}</span>
          )}
          <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground empty:hidden">
            {PRIORITIES.filter(({ value }) => value === task.priority).map(({ label, color }) => (
              <span key={label} className={`flex items-center gap-1 font-semibold ${color}`}>
                <Flag aria-hidden="true" className="size-3.5 fill-current" />
                {label}
              </span>
            ))}
            {hasDate && task.date && <span>{processDateText(task.date)}</span>}
            {task.time && (
              <span className="flex items-center gap-1 tabular-nums">
                <Clock aria-hidden="true" className="size-3.5" />
                {processTimeText(task.time)}
              </span>
            )}
            {!isDoneDayHidden && task.doneAt && <span>{processPastDayText(processDoneDay(task.doneAt))} 완료</span>}
            {!task.doneAt && (task.postponeCount ?? 0) >= MANY_POSTPONES && <span>{task.postponeCount}번 미룸</span>}
            {task.repeatRule && <span>{processRepeatText(task.repeatRule)} 반복</span>}
            {!isGoalHidden && task.goal && (
              <span className="flex min-w-0 items-center gap-1">
                <Target aria-hidden="true" className="size-3.5 shrink-0" />
                <GoalName goal={task.goal} />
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
        {checklist.length > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${task.title} 체크리스트, ${checklist.length}개 중 ${doneCount}개 끝냄`}
            onClick={() => setIsOpen(!isOpen)}
            className="flex min-w-12 shrink-0 items-center justify-center gap-1 px-2 text-sm text-muted-foreground tabular-nums outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
          >
            {doneCount}/{checklist.length}
            <ChevronDown aria-hidden="true" className={`size-4 transition-[rotate] ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        )}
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
      </div>
      <Fold isOpen={isOpen && checklist.length > 0}>
        <ul aria-label={`${task.title} 체크리스트`} className="pb-2 pl-13">
          {checklist.map((item, index) => (
            <li key={index}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 pr-4">
                <input
                  type="checkbox"
                  checked={item.isDone}
                  onChange={() => !saving && handleItem(index)}
                  className="size-5 shrink-0 cursor-pointer"
                />
                <span className="min-w-0 wrap-anywhere">
                  <span data-done={item.isDone} className="strike">
                    {item.title}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Fold>
    </MotionRow>
  );
};
