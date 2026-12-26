import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { processSortAccessibility, processVertical, useSortSensors } from '@/components/sortable';
import type { BookListItem } from './book';
import { BookCover } from './BookCover';

type RowProps = { book: BookListItem; order: number; canMove: boolean };

const PlannedBook = ({ book, order, canMove }: RowProps) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: book.id,
    disabled: !canMove,
    attributes: { roleDescription: '옮길 수 있는 책' },
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex bg-card ${isDragging ? 'relative z-10 shadow-md' : ''}`}
    >
      <Link
        to={`/library/${book.id}`}
        onClick={() => scrollTo(0, 0)}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 outline-ring hover:bg-accent/50 focus-visible:outline-3"
      >
        <span className="w-11 shrink-0 pl-2 text-center font-semibold text-muted-foreground tabular-nums">{order}</span>
        <BookCover title={book.title} coverUrl={book.coverUrl} className="w-12" />
        <span className="grid min-w-0 gap-0.5">
          <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere">{book.title}</span>
          {book.author && <span className="truncate text-sm text-muted-foreground">{book.author}</span>}
        </span>
      </Link>
      {canMove && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`${book.title} 순서 바꾸기`}
          // 폰에서 손잡이를 끌 때 화면이 함께 스크롤되지 않게 한다
          className="grid w-12 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground outline-ring focus-visible:outline-3 active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-5" />
        </button>
      )}
    </li>
  );
};

type Props = { books: BookListItem[]; onReorder: (ids: string[]) => void };

/** 읽을 예정인 책. 손잡이를 끌어 읽을 순서를 바꾼다 */
export const PlannedBooks = ({ books, onReorder }: Props) => {
  const sensors = useSortSensors();
  const ids = books.map(({ id }) => id);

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
      accessibility={processSortAccessibility(books)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className={`${LIST_CLASS} max-w-2xl`}>
          {books.map((book, index) => (
            <PlannedBook key={book.id} book={book} order={index + 1} canMove={books.length > 1} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
};
