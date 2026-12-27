import { useState } from 'react';
import { closestCenter, type CollisionDetection, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { LIST_CLASS } from '@/components/list';
import { processSortAccessibility, processVertical, useSortSensors } from '@/components/sortable';
import type { Task } from './task';
import { TaskDialog } from './TaskDialog';
import { TaskRow } from './TaskRow';

type Props = {
  tasks: Task[];
  hasDate?: boolean;
  isGoalHidden?: boolean;
  isDoneDayHidden?: boolean;
  onCheck: (task: Task, isDone: boolean) => void;
  /** 없으면 순서를 바꿀 수 없다 */
  onReorder?: (ids: string[]) => void;
  onSaved: (text: string) => void;
};

// 같은 묶음 안에서만 자리를 바꾼다
const processCollision: CollisionDetection = (args) => {
  const group = args.active.data.current?.sortable.containerId;
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(({ data }) => data.current?.sortable.containerId === group),
  });
};

export const TaskList = ({ tasks, hasDate, isGoalHidden, isDoneDayHidden, onCheck, onReorder, onSaved }: Props) => {
  const [editing, setEditing] = useState<Task | null>(null);
  const sensors = useSortSensors();
  // 날짜별로 늘어놓은 목록에서는 날짜와 중요도가 모두 같아야 한 묶음이다. 옮길 수 없는 목록은 받은 순서를 지킨다
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    const key = onReorder ? `${hasDate ? task.date : ''}/${task.priority}` : '';
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }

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
        accessibility={processSortAccessibility(tasks)}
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
                  isDoneDayHidden={isDoneDayHidden}
                  canMove={!!onReorder && group.length > 1}
                  onCheck={onCheck}
                  onEdit={() => setEditing(task)}
                  onSaved={onSaved}
                />
              ))}
            </SortableContext>
          ))}
        </ul>
      </DndContext>
      {editing && <TaskDialog task={editing} defaultDate={null} onClose={() => setEditing(null)} onSaved={handleSaved} />}
    </>
  );
};
