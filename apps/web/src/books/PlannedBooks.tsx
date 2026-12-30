import { SortableList } from '@/components/SortableList';
import type { BookListItem } from './book';
import { BookCover } from './BookCover';

type Props = { books: BookListItem[]; onReorder: (ids: string[]) => void };

/** 읽을 예정인 책. 손잡이를 끌어 읽을 순서를 바꾼다 */
export const PlannedBooks = ({ books, onReorder }: Props) => (
  <SortableList items={books} path="/library" onReorder={onReorder}>
    {({ title, author, coverUrl }) => (
      <>
        <BookCover title={title} coverUrl={coverUrl} className="w-12" />
        <span className="grid min-w-0 gap-0.5">
          <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere">{title}</span>
          {author && <span className="truncate text-sm text-muted-foreground">{author}</span>}
        </span>
      </>
    )}
  </SortableList>
);
