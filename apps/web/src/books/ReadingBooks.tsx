import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { CountUp } from '@/components/CountUp';
import { PageLink } from '@/components/PageLink';
import { CARD_LINK_CLASS, LIST_CLASS } from '@/components/list';
import { CardContent } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import type { NoticeContent } from '@/tasks/Notice';
import {
  type BookListItem,
  POSITION_UNITS,
  processBookRequest,
  processPendingBook,
  processLimit,
  processPercent,
  processSortReading,
} from './book';
import { BookCover } from './BookCover';
import { type Finish, FinishReview } from './FinishReview';
import { LogSheet } from './LogSheet';
import { ProgressBar } from './ProgressBar';

type Props = {
  /** 0이 아니면 책을 불러오자마자 기록할 수 있게 한다. 다시 요청할 때마다 늘어난다 */
  logRequest: number;
  /** 독서 기록을 바꾼 뒤에 부른다. 결과를 알리고 독서 습관을 새로 불러와야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const SHOWN_COUNT = 3;

/** 홈에서 읽는 중인 책을 눌러 읽은 위치를 바로 기록한다 */
export const ReadingBooks = ({ logRequest, onChanged }: Props) => {
  const list = useRef<HTMLDivElement>(null);
  const [books, setBooks] = useState<BookListItem[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [logging, setLogging] = useState<BookListItem | null>(null);
  /** 방금 완독해 후기를 쓰는 책과, 후기 없이 닫을 때 보여 줄 알림 */
  const [reviewing, setReviewing] = useState<{ book: BookListItem; notice: NoticeContent; finish: Finish } | null>(null);

  const processLoad = async () => {
    const response = await processBookRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setBooks(((await response.json()) as BookListItem[]).map(processPendingBook));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const reading = processSortReading(books?.filter(({ status }) => status === 'READING') ?? []);

  useEffect(() => {
    if (!logRequest || !books) return;
    // 여러 권을 읽고 있으면 어느 책인지 고르도록 카드까지만 데려간다
    if (reading.length === 1) setLogging(reading[0]);
    else {
      list.current?.scrollIntoView({ block: 'center' });
      list.current?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
    }
  }, [logRequest, !!books]);

  return (
    <div ref={list}>
      <CardContent>
        <LoadState name="책을" isLoaded={!!books} isFailed={isFailed} onRetry={processLoad} />
        {reading.length > 0 && (
          <ul className={LIST_CLASS}>
            {reading.slice(0, SHOWN_COUNT).map((book) => {
              const percent = processPercent(book);
              const unit = POSITION_UNITS[book.progressUnit];
              return (
                <li key={book.id} data-book={book.id} className="flex">
                  <button
                    type="button"
                    aria-label={`${book.title} 진행도 입력`}
                    onClick={() => setLogging(book)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                  >
                    <BookCover title={book.title} coverUrl={book.coverUrl} className="w-10" />
                    <span className="grid min-w-0 flex-1 gap-1.5">
                      <span className="truncate font-semibold">{book.title}</span>
                      {percent !== null && <ProgressBar book={book} />}
                      <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                        <span>
                          <CountUp value={book.position} />
                          {book.progressUnit !== 'PERCENT' && percent !== null && ` / ${processLimit(book)}`}
                          {unit}
                        </span>
                        {book.progressUnit !== 'PERCENT' && percent !== null && (
                          <span>
                            <CountUp value={percent} />%
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  <PageLink
                    to={`/library/${book.id}`}
                    state={{ back: { to: '/', label: '홈' }, preview: book }}
                    aria-label={`${book.title} 자세히 보기`}
                    className="grid w-12 shrink-0 place-items-center text-muted-foreground outline-ring hover:bg-accent/50 focus-visible:outline-3"
                  >
                    <ChevronRight aria-hidden="true" />
                  </PageLink>
                </li>
              );
            })}
          </ul>
        )}
        {books && (reading.length === 0 || reading.length > SHOWN_COUNT) && (
          <Link to="/library" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
            {reading.length ? `읽는 중인 책 ${reading.length}권 모두 보기` : '서재에서 다음에 읽을 책을 골라 보세요'}
            <ChevronRight aria-hidden="true" />
          </Link>
        )}
      </CardContent>
      {logging && (
        <LogSheet
          book={logging}
          onClose={() => setLogging(null)}
          onChanged={(notice) => {
            onChanged(notice);
            void processLoad();
          }}
          onFinished={(notice, canReview) => {
            const cover = list.current?.querySelector(`[data-book="${logging.id}"] > button > :first-child`);
            setReviewing({ book: logging, notice, finish: { from: cover?.getBoundingClientRect(), canReview } });
            void processLoad();
          }}
        />
      )}
      {reviewing && (
        <FinishReview
          book={reviewing.book}
          finish={reviewing.finish}
          hasShelf={false}
          onClose={() => {
            setReviewing(null);
            onChanged(reviewing.notice);
          }}
          onSaved={(notice) => {
            setReviewing(null);
            onChanged(notice);
          }}
        />
      )}
    </div>
  );
};
