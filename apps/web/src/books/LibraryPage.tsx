import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { type Book, BOOK_STATUSES, processBookRequest } from './book';
import { BookCover } from './BookCover';

const EMPTY_TEXT = {
  READING: '읽는 중인 책이 없어요. 책을 추가하거나 읽을 예정인 책을 시작해 보세요.',
  PLANNED: '읽고 싶은 책을 추가해 두면 여기에서 다음 책을 고를 수 있어요.',
  FINISHED: '다 읽은 책이 여기에 쌓여요. 예전에 읽은 책도 추가할 수 있어요.',
  DROPPED: '읽다가 멈춘 책이 없어요.',
};

export const LibraryPage = () => {
  const [params, setParams] = useSearchParams();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const status = BOOK_STATUSES.find(({ value }) => value === params.get('status'))?.value ?? 'READING';

  const processLoad = async () => {
    const response = await processBookRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setBooks(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const shown = books?.filter((book) => book.status === status) ?? [];
  // 읽을 예정은 추가한 순서대로, 나머지는 최근 것부터 보여 준다
  if (status === 'FINISHED') shown.sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));
  else if (status !== 'PLANNED') shown.reverse();

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="text-3xl">서재</h1>
        <Button asChild>
          <Link to="/library/add" onClick={() => scrollTo(0, 0)}>
            책 추가
          </Link>
        </Button>
      </div>
      <LoadState name="책을" isLoaded={!!books} isFailed={isFailed} onRetry={processLoad} />
      {books && (
        <>
          <fieldset className="grid max-w-md grid-cols-4 gap-1">
            <legend className="sr-only">책 상태</legend>
            {BOOK_STATUSES.map(({ value, label }) => (
              <label key={value} className={`${OPTION_CLASS} h-14 content-center text-center text-sm`}>
                <input
                  type="radio"
                  name="library-status"
                  className="sr-only"
                  checked={status === value}
                  onChange={() => setParams(value === 'READING' ? {} : { status: value }, { replace: true })}
                />
                {label}
                <span className="tabular-nums">{books.filter((book) => book.status === value).length}권</span>
              </label>
            ))}
          </fieldset>
          {shown.length > 0 ? (
            <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 lg:gap-x-5">
              {shown.map(({ id, title, author, coverUrl }) => (
                <li key={id}>
                  <Link
                    to={`/library/${id}`}
                    onClick={() => scrollTo(0, 0)}
                    className="grid gap-1 rounded-sm outline-ring focus-visible:outline-3 focus-visible:outline-offset-4"
                  >
                    <BookCover title={title} coverUrl={coverUrl} className="w-full" />
                    <span className="mt-1 line-clamp-2 leading-snug font-semibold wrap-anywhere">{title}</span>
                    {author && <span className="truncate text-sm text-muted-foreground">{author}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{EMPTY_TEXT[status]}</p>
          )}
          {books.some(({ sourceUrl }) => sourceUrl) && <p className="text-sm text-muted-foreground">책 정보 제공: YES24</p>}
        </>
      )}
    </div>
  );
};
