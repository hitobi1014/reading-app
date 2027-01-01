import { useState } from 'react';
import { closestCenter, type CollisionDetection, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { LIST_CLASS } from '@/components/list';
import { useMotionRows } from '@/components/MotionRow';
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
  /** 검색 결과처럼 자주 바뀌어 줄이 벌어지고 접히면 안 되는 목록 */
  isStill?: boolean;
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

export const TaskList = ({ tasks, hasDate, isGoalHidden, isDoneDayHidden, onCheck, onReorder, isStill, onSaved }: Props) => {
  const [editing, setEditing] = useState<Task | null>(null);
  const sensors = useSortSensors();
  const { rows, handleLeft } = useMotionRows(tasks, isStill);
  // 날짜별로 늘어놓은 목록에서는 날짜와 중요도가 모두 같아야 한 묶음이다. 옮길 수 없는 목록은 받은 순서를 지킨다
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const task = row.item;
    const key = onReorder ? `${hasDate ? task.date : ''}/${task.priority}` : '';
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const { containerId, items } = active.data.current!.sortable;
    const ids = groups.get(containerId)?.map(({ item }) => item.id) ?? [];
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
        {/* 마지막 줄이 접힌 뒤에는 빈 테두리도 남기지 않는다 */}
        <ul className={`${LIST_CLASS} empty:hidden`}>
          {[...groups].map(([key, group]) => (
            <SortableContext key={key} id={key} items={group.map(({ item }) => item.id)} strategy={verticalListSortingStrategy}>
              {group.map(({ item: task, motion }) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  hasDate={hasDate}
                  isGoalHidden={isGoalHidden}
                  isDoneDayHidden={isDoneDayHidden}
                  motion={motion}
                  onLeft={() => handleLeft(task.id)}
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
