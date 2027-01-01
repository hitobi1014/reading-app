import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ExternalLink, Target } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { BookCollections } from '@/collections/BookCollections';
import { PageLink } from '@/components/PageLink';
import { processGoalName, processLongDate } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import {
  type BookDetail,
  BOOK_FORMATS,
  BOOK_GENRES,
  BOOK_STATUSES,
  processBookRequest,
  processLimit,
  processPendingBook,
  type ReadingLog,
  TOTAL_UNITS,
} from './book';
import { BookCover } from './BookCover';
import { BookDeleteButton } from './BookDeleteButton';
import { BookDialog } from './BookDialog';
import { type Finish, FinishReview } from './FinishReview';
import { LogSheet } from './LogSheet';
import { Notes } from './Notes';
import { ProgressCard } from './ProgressCard';
import { ReadingLogs } from './ReadingLogs';
import { ReviewCard } from './ReviewCard';
import { ReviewSheet } from './ReviewSheet';
import { Rounds } from './Rounds';
import { StartSheet } from './StartSheet';

export const BookPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  /** 열려 있는 진행도 창. 고칠 기록이 있으면 그 기록 */
  const [logging, setLogging] = useState<{ log?: ReadingLog } | null>(null);
  /** 열려 있는 후기 창. 방금 완독했으면 후기 없이 닫을 때 보여 줄 알림이 있다 */
  const [reviewing, setReviewing] = useState<{ notice?: NoticeContent; finish?: Finish } | null>(null);
  const cover = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const processLoad = async () => {
    const response = await processBookRequest('GET', `/${id}`);
    const isGone = response?.status === 404 || response?.status === 400;
    setIsMissing(isGone);
    setIsFailed(!response?.ok && !isGone);
    if (response?.ok) setBook(processPendingBook((await response.json()) as BookDetail));
  };

  useEffect(() => {
    // 다른 회차로 옮기면 앞에 보던 회차가 남아 보이지 않게 한다
    setBook(null);
    void processLoad();
  }, [id]);

  const tab = book?.status === 'PAUSED' ? 'DROPPED' : book?.status;
  const back: { to: string; label: string } = location.state?.back ?? {
    to: `/library${tab && tab !== 'READING' ? `?status=${tab}` : ''}`,
    label: '서재',
  };

  const handleChanged = (content: NoticeContent) => {
    setNotice(content);
    void processLoad();
  };

  const handleFinished = (content: NoticeContent, canReview = true) => {
    setReviewing({ notice: content, finish: { from: cover.current?.firstElementChild?.getBoundingClientRect(), canReview } });
    void processLoad();
  };

  const handleStatus = async (
    { status: before, startedOn, finishedOn }: BookDetail,
    status: BookDetail['status'],
    text: string,
  ) => {
    const response = await processBookRequest('PATCH', `/${id}`, { status });
    if (!response?.ok) return setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    (status === 'FINISHED' ? handleFinished : handleChanged)({
      text,
      onUndo: async () => {
        const undone = await processBookRequest('PATCH', `/${id}`, { status: before, startedOn, finishedOn });
        handleChanged({ text: undone?.ok ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
      },
    });
  };

  const handleReread = (newId: string) => {
    setNotice({
      text: '다시 읽기 시작했어요.',
      onUndo: async () => {
        const undone = await processBookRequest('DELETE', `/${newId}`);
        if (!undone?.ok) return setNotice({ text: '되돌리지 못했어요. 연결을 확인해 주세요.' });
        setNotice({ text: '다시 읽기를 취소했어요.' });
        navigate(`/library/${id}`, { replace: true, state: location.state });
        // 그사이 지난 회차로 돌아와 있으면 주소가 그대로라 직접 새로 불러온다
        void processLoad();
      },
    });
    scrollTo(0, 0);
    navigate(`/library/${newId}`, { state: location.state });
  };

  const reviewProps = {
    onClose: () => {
      setReviewing(null);
      if (reviewing?.notice) setNotice(reviewing.notice);
    },
    onSaved: (content: NoticeContent) => {
      setReviewing(null);
      handleChanged(content);
    },
  };

  const shownBook = isMissing ? null : book;
  /** 불러오는 동안에도 누른 표지가 이어지게, 목록에서 넘겨받은 제목과 표지를 먼저 그린다 */
  const head: Pick<BookDetail, 'title' | 'coverUrl'> | null = shownBook ?? (isMissing ? null : location.state?.preview);
  const isLastRound = shownBook?.rounds.at(-1)?.id === shownBook?.id;
  return (
    <div className="mx-auto grid max-w-2xl gap-6 px-5 py-6">
      <div className="flex items-center justify-between gap-3">
        <PageLink to={back.to} isBack className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          {back.label}
        </PageLink>
        {shownBook && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
              수정
            </Button>
            <BookDeleteButton book={shownBook} onDeleted={() => navigate(back.to, { replace: true })} />
          </div>
        )}
      </div>
      {head && (
        <div ref={cover} data-page-cover className="flex gap-4">
          <BookCover title={head.title} coverUrl={head.coverUrl} className="w-28 self-start sm:w-36" />
          <div className="grid min-w-0 content-start gap-1">
            <h1 className="text-2xl leading-snug wrap-anywhere">{head.title}</h1>
            {shownBook && (
              <>
                {shownBook.author && <p className="wrap-anywhere">{shownBook.author}</p>}
                {shownBook.publisher && <p className="wrap-anywhere text-muted-foreground">{shownBook.publisher}</p>}
                {shownBook.genre && (
                  <p className="text-muted-foreground">{BOOK_GENRES.find(({ value }) => value === shownBook.genre)!.label}</p>
                )}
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
              </>
            )}
          </div>
        </div>
      )}
      {isMissing ? (
        <p>삭제했거나 없는 책이에요. 돌아가 다른 책을 골라 주세요.</p>
      ) : (
        <LoadState name="책을" isLoaded={!!book} isFailed={isFailed} onRetry={processLoad} />
      )}
      {shownBook && (
        <>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <h2 className="text-xl">
                {(shownBook.round > 1 || shownBook.rounds.length > 1) && `${shownBook.round}회차 `}
                {BOOK_STATUSES.find(({ value }) => value === shownBook.status)!.label}
              </h2>
              {shownBook.startedOn && <p className="text-muted-foreground">{processLongDate(shownBook.startedOn)}에 시작</p>}
              {shownBook.finishedOn && <p className="text-muted-foreground">{processLongDate(shownBook.finishedOn)}에 완독</p>}
              {shownBook.goal && (
                <PageLink
                  to={`/goals/${shownBook.goal.id}`}
                  state={{ back: { to: `/library/${id}`, label: '책' } }}
                  className="flex min-h-12 items-center gap-2 justify-self-start"
                >
                  <Target aria-hidden="true" className="size-5 shrink-0 text-primary" />
                  <span className="sr-only">연결한 프로젝트</span>
                  <span className="min-w-0 wrap-anywhere underline underline-offset-4">{processGoalName(shownBook.goal)}</span>
                </PageLink>
              )}
            </div>
            {shownBook.status === 'PLANNED' && (
              <Button type="button" onClick={() => setIsStarting(true)}>
                읽기 시작
              </Button>
            )}
            {shownBook.status !== 'PLANNED' && (shownBook.status === 'READING' || shownBook.position > 0) && (
              <ProgressCard book={shownBook} onOpen={shownBook.status === 'READING' ? () => setLogging({}) : undefined} />
            )}
            {shownBook.status === 'READING' && shownBook.position === processLimit(shownBook) && (
              <Button type="button" onClick={() => handleStatus(shownBook, 'FINISHED', '완독했어요!')}>
                완독했어요!
              </Button>
            )}
            {shownBook.status === 'FINISHED' && isLastRound && (
              <Button type="button" variant="outline" onClick={() => setIsStarting(true)}>
                다시 읽기
              </Button>
            )}
            {(shownBook.status === 'PAUSED' || shownBook.status === 'DROPPED') && (
              <Button type="button" onClick={() => handleStatus(shownBook, 'READING', '이어서 읽어요.')}>
                이어 읽기
              </Button>
            )}
          </div>
          <BookCollections bookId={shownBook.id} onSaved={(text) => setNotice({ text })} />
          {(shownBook.status === 'FINISHED' || shownBook.rating || shownBook.shortReview || shownBook.longReview) && (
            <ReviewCard book={shownBook} onEdit={() => setReviewing({})} />
          )}
          {(shownBook.status !== 'PLANNED' || shownBook.notes.length > 0) && <Notes book={shownBook} onChanged={handleChanged} />}
          {shownBook.rounds.length > 1 && <Rounds book={shownBook} />}
          {shownBook.logs.length > 0 && (
            <ReadingLogs book={shownBook} onEdit={(log) => setLogging({ log })} onChanged={handleChanged} />
          )}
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
      {isStarting && shownBook && (
        <StartSheet
          book={shownBook}
          onClose={() => setIsStarting(false)}
          onChanged={handleChanged}
          onReread={shownBook.status === 'FINISHED' ? handleReread : undefined}
        />
      )}
      {logging && shownBook && (
        <LogSheet
          book={shownBook}
          log={logging.log}
          onClose={() => setLogging(null)}
          onChanged={handleChanged}
          onFinished={handleFinished}
        />
      )}
      {reviewing?.finish && shownBook && <FinishReview finish={reviewing.finish} hasShelf {...reviewProps} book={shownBook} />}
      {reviewing && !reviewing.finish && shownBook && <ReviewSheet isJustFinished={false} {...reviewProps} book={shownBook} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
