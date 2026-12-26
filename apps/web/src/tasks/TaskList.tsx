import { useState } from 'react';
import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { LIST_CLASS } from '@/components/list';
import type { Task } from './task';
import { TaskDialog } from './TaskDialog';
import { TaskRow } from './TaskRow';

type Props = {
  tasks: Task[];
  hasDate?: boolean;
  isGoalHidden?: boolean;
  onCheck: (task: Task, isDone: boolean) => void;
  /** 없으면 순서를 바꿀 수 없다 */
  onReorder?: (ids: string[]) => void;
  onSaved: (text: string) => void;
};

const processVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

// 같은 묶음 안에서만 자리를 바꾼다
const processCollision: CollisionDetection = (args) => {
  const group = args.active.data.current?.sortable.containerId;
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(({ data }) => data.current?.sortable.containerId === group),
  });
};

export const TaskList = ({ tasks, hasDate, isGoalHidden, onCheck, onReorder, onSaved }: Props) => {
  const [editing, setEditing] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // 날짜별로 늘어놓은 목록에서는 날짜와 중요도가 모두 같아야 한 묶음이다
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    const key = `${hasDate ? task.date : ''}/${task.priority}`;
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }

  const processName = (id: string | number) => tasks.find((task) => task.id === id)?.title;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const { containerId, items } = active.data.current!.sortable;
    const ids = groups.get(containerId)?.map(({ id }) => id) ?? [];
    onReorder?.(arrayMove(ids, items.indexOf(active.id), items.indexOf(over.id)));
  };

  const handleSaved = (text: string) => {
    setEditing(null);
    onSaved(text);
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={processCollision}
        modifiers={[processVertical]}
        onDragEnd={handleDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable: '스페이스 키로 집고, 위아래 방향키로 옮긴 뒤, 스페이스 키로 놓으세요. 취소하려면 Esc 키를 누르세요.',
          },
          announcements: {
            onDragStart: ({ active }) => `‘${processName(active.id)}’ 집었어요.`,
            onDragOver: ({ over }) => (over ? `‘${processName(over.id)}’ 자리예요.` : undefined),
            onDragEnd: ({ active }) => `‘${processName(active.id)}’ 놓았어요.`,
            onDragCancel: () => '옮기지 않았어요.',
          },
        }}
      >
        <ul className={LIST_CLASS}>
          {[...groups].map(([key, group]) => (
            <SortableContext key={key} id={key} items={group} strategy={verticalListSortingStrategy}>
              {group.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  hasDate={hasDate}
                  isGoalHidden={isGoalHidden}
                  canMove={!!onReorder && group.length > 1}
                  onCheck={onCheck}
                  onEdit={() => setEditing(task)}
                />
              ))}
            </SortableContext>
          ))}
        </ul>
      </DndContext>
      {editing && (
        <TaskDialog task={editing} defaultDate={null} onClose={() => setEditing(null)} onSaved={handleSaved} />
      )}
    </>
  );
};
