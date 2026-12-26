import { useEffect, useState } from 'react';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { processLongDate } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { type Book, type BookDetail, BOOK_FORMATS, BOOK_STATUSES, processBookRequest, TOTAL_UNITS } from './book';
import { BookCover } from './BookCover';
import { BookDeleteButton } from './BookDeleteButton';
import { BookDialog } from './BookDialog';
import { ReadingCard } from './ReadingCard';

export const BookPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const processLoad = async () => {
    const response = await processBookRequest('GET', `/${id}`);
    const isGone = response?.status === 404 || response?.status === 400;
    setIsMissing(isGone);
    setIsFailed(!response?.ok && !isGone);
    if (response?.ok) setBook(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, [id]);

  const back = `/library${book && book.status !== 'READING' ? `?status=${book.status}` : ''}`;

  const handleStatus = async (status: Book['status']) => {
    const before = book!;
    setBook({ ...before, status });
    const response = await processBookRequest('PATCH', `/${id}`, { status });
    if (response?.ok) {
      const { label } = BOOK_STATUSES.find(({ value }) => value === status)!;
      setNotice({ text: `‘${label}’ 상태로 바꿨어요.`, onUndo: () => handleUndo(before) });
      return processLoad();
    }
    setBook(before);
    setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 골라 주세요.' });
  };

  // 상태를 바꾸면 날짜도 바뀌거나 지워지므로 함께 되돌린다
  const handleUndo = async ({ status, startedOn, finishedOn }: Book) => {
    const response = await processBookRequest('PATCH', `/${id}`, { status, startedOn, finishedOn });
    if (!response?.ok) setNotice({ text: '되돌리지 못했어요. 연결을 확인하고 상태를 다시 골라 주세요.' });
    await processLoad();
  };

  const shownBook = isMissing ? null : book;
  return (
    <div className="mx-auto grid max-w-2xl gap-6 px-5 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link to={back} className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          서재
        </Link>
        {shownBook && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
              수정
            </Button>
            <BookDeleteButton book={shownBook} onDeleted={() => navigate(back, { replace: true })} />
          </div>
        )}
      </div>
      {isMissing ? (
        <p>삭제했거나 없는 책이에요. 서재로 돌아가 다른 책을 골라 주세요.</p>
      ) : (
        <LoadState name="책을" isLoaded={!!book} isFailed={isFailed} onRetry={processLoad} />
      )}
      {shownBook && (
        <>
          <div className="flex gap-4">
            <BookCover title={shownBook.title} coverUrl={shownBook.coverUrl} className="w-28 self-start sm:w-36" />
            <div className="grid min-w-0 content-start gap-1">
              <h1 className="text-2xl leading-snug wrap-anywhere">{shownBook.title}</h1>
              {shownBook.author && <p className="wrap-anywhere">{shownBook.author}</p>}
              {shownBook.publisher && <p className="wrap-anywhere text-muted-foreground">{shownBook.publisher}</p>}
              <p className="text-muted-foreground">
                {BOOK_FORMATS.find(({ value }) => value === shownBook.format)!.label}
                {shownBook.total && `, 전체 ${shownBook.total.toLocaleString('ko-KR')}${TOTAL_UNITS[shownBook.progressUnit]}`}
              </p>
              {shownBook.sourceUrl && (
                <a
                  href={shownBook.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-12 items-center gap-1 justify-self-start text-sm text-muted-foreground underline underline-offset-4"
                >
                  책 정보 제공: YES24
                  <ExternalLink aria-hidden="true" className="size-4" />
                  <span className="sr-only">(새 창)</span>
                </a>
              )}
            </div>
          </div>
          <section className="grid gap-2">
            <h2 className="text-xl">상태</h2>
            <fieldset className="grid grid-cols-4 gap-1 rounded-md border bg-card p-1">
              <legend className="sr-only">책 상태</legend>
              {BOOK_STATUSES.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="status"
                    className="sr-only"
                    checked={shownBook.status === value}
                    onChange={() => handleStatus(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <p className="text-muted-foreground empty:hidden">
              {[
                shownBook.startedOn && `${processLongDate(shownBook.startedOn)}에 시작`,
                shownBook.finishedOn && `${processLongDate(shownBook.finishedOn)}에 완독`,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
          </section>
          <ReadingCard
            book={shownBook}
            onChanged={(content) => {
              setNotice(content);
              void processLoad();
            }}
            onFinish={() => handleStatus('FINISHED')}
          />
        </>
      )}
      {isEditing && shownBook && (
        <BookDialog
          book={shownBook}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            setNotice({ text: '바꾼 내용을 저장했어요.' });
            void processLoad();
          }}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
