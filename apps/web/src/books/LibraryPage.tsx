import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { OPTION_CLASS } from '@/components/option';
import { PageGuide } from '@/guide/PageGuide';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import {
  BOOK_STATUSES,
  type BookListItem,
  processBookRequest,
  processPendingBook,
  processPercent,
  processSortPlanned,
  processSortReading,
} from './book';
import { BookCover } from './BookCover';
import { BookShelf } from './BookShelf';
import { PlannedBooks } from './PlannedBooks';
import { ProgressBar } from './ProgressBar';
import { ReadingGoalCard } from './ReadingGoalCard';

// 잠시 중단한 책과 그만 읽은 책은 한 칸에 모으고 책마다 표시한다
const TABS = [
  { value: 'READING', label: '읽는 중' },
  { value: 'PLANNED', label: '읽을 예정' },
  { value: 'FINISHED', label: '완독' },
  { value: 'DROPPED', label: '중단' },
] as const;

const processTab = ({ status }: BookListItem) => (status === 'PAUSED' ? 'DROPPED' : status);

const EMPTY_TEXT = {
  READING: '읽는 중인 책이 없어요. 책을 추가하거나 읽을 예정인 책을 시작해 보세요.',
  PLANNED: '읽고 싶은 책을 추가해 두면 여기에서 다음 책을 고를 수 있어요.',
  FINISHED: '다 읽은 책이 여기에 쌓여요. 예전에 읽은 책도 추가할 수 있어요.',
  DROPPED: '읽다가 멈춘 책이 없어요.',
};

export const LibraryPage = () => {
  const [params, setParams] = useSearchParams();
  const [books, setBooks] = useState<BookListItem[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const isList = params.get('view') === 'list';
  const tab = TABS.find(({ value }) => value === params.get('status'))?.value ?? 'READING';

  const processLoad = async () => {
    const response = await processBookRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setBooks(((await response.json()) as BookListItem[]).map(processPendingBook));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleReorder = async (ids: string[]) => {
    setNotice(null);
    setBooks(
      (current) =>
        current && current.map((book) => (ids.includes(book.id) ? { ...book, sortOrder: ids.indexOf(book.id) } : book)),
    );
    const response = await processBookRequest('PUT', '/order', { ids });
    if (response?.ok) return;
    setNotice({ text: '순서를 저장하지 못했어요. 연결을 확인하고 다시 옮겨 주세요.' });
    await processLoad();
  };

  const tabBooks = books?.filter((book) => processTab(book) === tab) ?? [];
  // 읽을 예정은 정한 순서대로, 나머지는 최근 것부터 보여 준다
  const shown = tab === 'PLANNED' ? processSortPlanned(tabBooks) : processSortReading(tabBooks);
  if (tab === 'FINISHED') shown.sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h1 className="text-3xl">서재</h1>
          <PageGuide page="서재" />
        </div>
        <Button asChild>
          <Link to="/library/add" onClick={() => scrollTo(0, 0)}>
            책 추가
          </Link>
        </Button>
      </div>
      <LoadState name="책을" isLoaded={!!books} isFailed={isFailed} onRetry={processLoad} />
      {books && (
        <>
          <ReadingGoalCard books={books} onSaved={(text) => setNotice({ text })} />
          <fieldset className="grid max-w-md grid-cols-4 gap-1">
            <legend className="sr-only">책 상태</legend>
            {TABS.map(({ value, label }) => (
              <label key={value} className={`${OPTION_CLASS} h-14 content-center text-center text-sm`}>
                <input
                  type="radio"
                  name="library-status"
                  className="sr-only"
                  checked={tab === value}
                  onChange={() => setParams(value === 'READING' ? {} : { status: value }, { replace: true })}
                />
                {label}
                <span className="tabular-nums">{books.filter((book) => processTab(book) === value).length}권</span>
              </label>
            ))}
          </fieldset>
          {tab === 'PLANNED' && shown.length > 0 && <PlannedBooks books={shown} onReorder={handleReorder} />}
          {tab === 'FINISHED' && shown.length > 0 && (
            <fieldset className="grid w-48 grid-cols-2 gap-1">
              <legend className="sr-only">보는 방법</legend>
              {[
                { label: '책장', value: false },
                { label: '목록', value: true },
              ].map(({ label, value }) => (
                <label key={label} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="library-view"
                    className="sr-only"
                    checked={isList === value}
                    onChange={() => setParams({ status: tab, ...(value && { view: 'list' }) }, { replace: true })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {tab === 'FINISHED' && !isList && (
            <BookShelf
              books={shown}
              onChanged={(text) => {
                setNotice({ text });
                void processLoad();
              }}
            />
          )}
          {tab !== 'PLANNED' && (tab !== 'FINISHED' || isList) && shown.length > 0 && (
            <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 lg:gap-x-5">
              {shown.map((book) => (
                <li key={book.id}>
                  <Link
                    to={`/library/${book.id}`}
                    onClick={() => scrollTo(0, 0)}
                    className="grid gap-1 rounded-sm outline-ring focus-visible:outline-3 focus-visible:outline-offset-4"
                  >
                    <BookCover title={book.title} coverUrl={book.coverUrl} className="w-full" />
                    <span className="mt-1 line-clamp-2 leading-snug font-semibold wrap-anywhere">{book.title}</span>
                    {book.author && <span className="truncate text-sm text-muted-foreground">{book.author}</span>}
                    {book.round > 1 && <span className="text-sm">{book.round}회차</span>}
                    {tab === 'DROPPED' && (
                      <span className="text-sm">{BOOK_STATUSES.find(({ value }) => value === book.status)!.label}</span>
                    )}
                    {tab === 'READING' && processPercent(book) !== null && (
                      <span className="mt-1 grid gap-1 text-sm">
                        <ProgressBar book={book} />
                        {processPercent(book)}%
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {shown.length === 0 && <p className="text-muted-foreground">{EMPTY_TEXT[tab]}</p>}
          {books.some(({ sourceUrl }) => sourceUrl) && <p className="text-sm text-muted-foreground">책 정보 제공: YES24</p>}
        </>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
