import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { OPTION_CLASS } from '@/components/option';
import { PageGuide } from '@/guide/PageGuide';
import { Button } from '@/components/ui/button';
import { GenreFill } from '@/level/GenreFill';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import {
  type BookListItem,
  GENRE_OPTIONS,
  processBookRequest,
  processPendingBook,
  processSortPlanned,
  processSortReading,
} from './book';
import { BookGrid } from './BookGrid';
import { BookShelf } from './BookShelf';
import { GenreCard } from './GenreCard';
import { PlannedBooks } from './PlannedBooks';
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
  const isByRating = params.get('sort') === 'rating';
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
  const genre = tab === 'FINISHED' ? (GENRE_OPTIONS.find(({ value }) => value === params.get('genre'))?.value ?? null) : null;
  const genreBooks = genre ? tabBooks.filter((book) => (book.genre ?? 'NONE') === genre) : tabBooks;
  // 읽을 예정은 정한 순서대로, 나머지는 최근 것부터 보여 준다
  const shown = tab === 'PLANNED' ? processSortPlanned(genreBooks) : processSortReading(genreBooks);
  if (tab === 'FINISHED') shown.sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));
  // 별점이 같으면 최근에 완독한 책이 앞이다
  if (isList && isByRating) shown.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  /** 완독에서 보는 방법. null이면 처음 상태로 되돌린다 */
  const handleParam = (key: 'genre' | 'view' | 'sort', value: string | null) =>
    setParams(
      (current) => {
        if (value) current.set(key, value);
        else current.delete(key);
        return current;
      },
      { replace: true },
    );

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
        // PC에서는 목표와 장르를 왼쪽에 두고 책을 오른쪽에 펼친다. 남는 높이는 장르 줄이 가져가 목표와 벌어지지 않는다
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-6">
          <div className="lg:col-start-1 lg:row-start-2">
            <ReadingGoalCard books={books} onSaved={(text) => setNotice({ text })} />
          </div>
          <fieldset className="grid max-w-md grid-cols-4 gap-1 lg:col-span-2 lg:row-start-1 lg:w-md">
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
          {tab === 'FINISHED' && tabBooks.length > 0 && (
            <div className="lg:col-start-1 lg:row-start-3">
              <GenreCard books={tabBooks} genre={genre} onPick={(value) => handleParam('genre', value)} />
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-2">
            {genre === 'NONE' && (
              <div className="grid gap-2">
                <p className="text-muted-foreground">장르가 없거나 기타인 책이에요. 책 수정에서 장르를 고를 수 있어요.</p>
                <GenreFill onFilled={processLoad} />
              </div>
            )}
            {tab === 'PLANNED' && shown.length > 0 && <PlannedBooks books={shown} onReorder={handleReorder} />}
            {tab === 'FINISHED' && shown.length > 0 && (
              <div className="flex flex-wrap justify-between gap-2">
                <fieldset className="grid w-36 grid-cols-2 gap-1">
                  <legend className="sr-only">보는 방법</legend>
                  {[
                    { label: '책장', value: null },
                    { label: '목록', value: 'list' },
                  ].map(({ label, value }) => (
                    <label key={label} className={OPTION_CLASS}>
                      <input
                        type="radio"
                        name="library-view"
                        className="sr-only"
                        checked={isList === !!value}
                        onChange={() => handleParam('view', value)}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                {isList && (
                  <fieldset className="grid w-40 grid-cols-2 gap-1">
                    <legend className="sr-only">순서</legend>
                    {[
                      { label: '최근순', value: null },
                      { label: '별점순', value: 'rating' },
                    ].map(({ label, value }) => (
                      <label key={label} className={OPTION_CLASS}>
                        <input
                          type="radio"
                          name="library-sort"
                          className="sr-only"
                          checked={isByRating === !!value}
                          onChange={() => handleParam('sort', value)}
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
            )}
            {tab === 'FINISHED' && !isList && (
              <BookShelf
                books={shown}
                onChanged={
                  genre
                    ? undefined
                    : (text) => {
                        setNotice({ text });
                        void processLoad();
                      }
                }
              />
            )}
            {tab !== 'PLANNED' && (tab !== 'FINISHED' || isList) && shown.length > 0 && <BookGrid books={shown} />}
            {shown.length === 0 && (
              <p className="text-muted-foreground">{genre ? '이 장르로 완독한 책이 없어요.' : EMPTY_TEXT[tab]}</p>
            )}
            {books.some(({ sourceUrl }) => sourceUrl) && (
              <p className="text-sm text-muted-foreground">책 정보 제공: YES24</p>
            )}
          </div>
        </div>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
