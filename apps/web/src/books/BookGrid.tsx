import { Link } from 'react-router';
import { BOOK_STATUSES, type BookListItem, processPercent } from './book';
import { BookCover } from './BookCover';
import { ProgressBar } from './ProgressBar';

type Props = {
  books: BookListItem[];
  /** 책 화면에서 돌아올 곳. 없으면 서재 */
  back?: { to: string; label: string };
};

/** 표지를 여러 열로 늘어놓는다. 표지 아래에 읽는 중이면 진행률, 완독했으면 별점, 나머지는 상태를 적는다 */
export const BookGrid = ({ books, back }: Props) => (
  <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:gap-x-5">
    {books.map((book) => (
      <li key={book.id}>
        <Link
          to={`/library/${book.id}`}
          state={back && { back }}
          onClick={() => scrollTo(0, 0)}
          className="grid gap-1 rounded-sm outline-ring focus-visible:outline-3 focus-visible:outline-offset-4"
        >
          <BookCover title={book.title} coverUrl={book.coverUrl} className="w-full" />
          <span className="mt-1 line-clamp-2 leading-snug font-semibold wrap-anywhere">{book.title}</span>
          {book.author && <span className="truncate text-sm text-muted-foreground">{book.author}</span>}
          {book.round > 1 && <span className="text-sm">{book.round}회차</span>}
          {book.status === 'FINISHED' && book.rating && (
            <span className="flex items-center gap-1 text-sm tabular-nums">
              <span aria-hidden="true" className="size-3.5 rounded-full border border-moon-line bg-moon" />
              <span className="sr-only">별점 </span>
              {book.rating}점
            </span>
          )}
          {book.status !== 'READING' && book.status !== 'FINISHED' && (
            <span className="text-sm">{BOOK_STATUSES.find(({ value }) => value === book.status)!.label}</span>
          )}
          {book.status === 'READING' && processPercent(book) !== null && (
            <span className="mt-1 grid gap-1 text-sm">
              <ProgressBar book={book} />
              {processPercent(book)}%
            </span>
          )}
        </Link>
      </li>
    ))}
  </ul>
);
