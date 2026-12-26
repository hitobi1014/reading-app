import { Pencil } from 'lucide-react';
import { type BookDetail, POSITION_UNITS, processLimit, processMinutesText, processPercent } from './book';
import { ProgressBar } from './ProgressBar';

type Props = {
  book: BookDetail;
  /** 없으면 누를 수 없고 보기만 한다 */
  onOpen?: () => void;
};

export const ProgressCard = ({ book, onOpen }: Props) => {
  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  const percent = processPercent(book);
  const minutes = book.logs.reduce((sum, log) => sum + (log.minutes ?? 0), 0);

  const content = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <strong className="text-3xl tabular-nums">{percent === null ? `${book.position}${unit}` : `${percent}%`}</strong>
        {percent !== null && book.progressUnit !== 'PERCENT' && (
          <span className="text-muted-foreground tabular-nums">
            {book.position} / {limit}
            {unit}
          </span>
        )}
      </span>
      {limit && <ProgressBar book={book} />}
      <span className="flex min-h-6 items-center justify-between gap-3">
        <span className="text-muted-foreground">{minutes > 0 && `지금까지 ${processMinutesText(minutes)} 읽음`}</span>
        {onOpen && (
          <span className="flex items-center gap-1.5 font-semibold text-primary">
            <Pencil aria-hidden="true" className="size-4" />
            진행도 입력
          </span>
        )}
      </span>
    </>
  );
  const className = 'grid w-full gap-3 rounded-lg border bg-card p-4 text-left';

  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={`${className} outline-ring hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
};
