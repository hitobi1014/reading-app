import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { BOOK_STATUSES, type BookListItem, processBookRequest, processPendingBook, processPercent } from '@/books/book';
import { BookCover } from '@/books/BookCover';
import { ProgressBar } from '@/books/ProgressBar';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';

type Props = { goalId: string };

/** 프로젝트에 연결한 책. 읽는 중인 책이 맨 위다 */
export const GoalBooks = ({ goalId }: Props) => {
  const [books, setBooks] = useState<BookListItem[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processBookRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setBooks(((await response.json()) as BookListItem[]).map(processPendingBook));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const goalBooks = BOOK_STATUSES.flatMap(({ value, label }) =>
    (books ?? []).filter(({ status, goal }) => status === value && goal?.id === goalId).map((book) => ({ ...book, label })),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>책</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="책을" isLoaded={!!books} isFailed={isFailed} onRetry={processLoad} />
        {goalBooks.length > 0 && (
          <>
            <ul className={LIST_CLASS}>
              {goalBooks.map((book) => {
                const percent = book.status === 'READING' ? processPercent(book) : null;
                return (
                  <li key={book.id}>
                    <PageLink
                      to={`/library/${book.id}`}
                      state={{ back: { to: `/goals/${goalId}`, label: '프로젝트' }, preview: book }}
                      className="flex items-center gap-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                    >
                      <BookCover title={book.title} coverUrl={book.coverUrl} className="w-10" />
                      <span className="grid min-w-0 flex-1 gap-1.5">
                        <span className="truncate font-semibold">{book.title}</span>
                        {percent !== null && <ProgressBar book={book} />}
                        <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                          {book.label}
                          {percent !== null && <span>{percent}%</span>}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    </PageLink>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-muted-foreground">책은 진행률에 넣지 않아요.</p>
          </>
        )}
        {books && !goalBooks.length && (
          <>
            <p className="text-muted-foreground">
              이 프로젝트에 도움이 되는 책을 모아 보세요. 책을 추가할 때나 책 화면의 ‘수정’에서 연결할 수 있어요.
            </p>
            <Link to="/library" onClick={() => scrollTo(0, 0)} className="flex min-h-12 items-center justify-between">
              서재로 가기
              <ChevronRight aria-hidden="true" className="text-muted-foreground" />
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );
};
