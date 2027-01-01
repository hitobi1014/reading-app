import type { ReactNode } from 'react';
import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from './list';
import { processSortAccessibility, processVertical, useSortSensors } from './sortable';

type Item = { id: string; title: string };

type RowProps = { item: Item; order: number; canMove: boolean; to: string; back?: Back; children: ReactNode };

/** 상세에서 돌아올 곳 */
type Back = { to: string; label: string };

const SortableRow = ({ item, order, canMove, to, back, children }: RowProps) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !canMove,
    attributes: { roleDescription: '옮길 수 있는 항목' },
  });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: [transition, 'scale 150ms', 'box-shadow 150ms'].filter(Boolean).join(', '),
      }}
      className={`flex bg-card ${isDragging ? 'relative z-10 shadow-md motion-safe:scale-102' : ''}`}
    >
      <Link
        to={to}
        state={back && { back }}
        onClick={() => scrollTo(0, 0)}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 outline-ring hover:bg-accent/50 focus-visible:outline-3"
      >
        <span className="w-11 shrink-0 pl-2 text-center font-semibold text-muted-foreground tabular-nums">{order}</span>
        {children}
      </Link>
      {canMove && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`${item.title} 순서 바꾸기`}
          // 폰에서 손잡이를 끌 때 화면이 함께 스크롤되지 않게 한다
          className="grid w-12 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground outline-ring focus-visible:outline-3 active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-5" />
        </button>
      )}
    </li>
  );
};

type Props<T> = {
  items: T[];
  /** 상세 주소의 앞부분. /library */
  path: string;
  back?: Back;
  onReorder: (ids: string[]) => void;
  /** 순번 오른쪽에 보일 내용 */
  children: (item: T) => ReactNode;
};

/** 순번이 붙은 목록. 손잡이를 끌어 순서를 바꾼다 */
export const SortableList = <T extends Item>({ items, path, back, onReorder, children }: Props<T>) => {
  const sensors = useSortSensors();
  const ids = items.map(({ id }) => id);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[processVertical]}
      onDragEnd={handleDragEnd}
      accessibility={processSortAccessibility(items)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className={`${LIST_CLASS} max-w-2xl`}>
          {items.map((item, index) => (
            <SortableRow
              key={item.id}
              item={item}
              order={index + 1}
              canMove={items.length > 1}
              to={`${path}/${item.id}`}
              back={back}
            >
              {children(item)}
            </SortableRow>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
};
