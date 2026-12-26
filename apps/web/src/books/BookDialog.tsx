import { type FormEvent, useEffect, useState } from 'react';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { GoalPicker } from '@/tasks/GoalPicker';
import { processToday } from '@/tasks/task';
import {
  type Book,
  type BookDetail,
  BOOK_FORMATS,
  BOOK_GENRES,
  BOOK_STATUSES,
  processBookRequest,
  processNowTime,
  type SearchItem,
  TOTAL_UNITS,
} from './book';
import { BookCover } from './BookCover';
import { TimeInput } from './TimeInput';

type Props = {
  /** 고칠 책. 없으면 새로 추가한다 */
  book?: BookDetail;
  /** 검색해서 고른 책 */
  item?: SearchItem;
  /** 직접 입력할 때 미리 채울 제목 */
  defaultTitle?: string;
  defaultFormat?: Book['format'];
  onClose: () => void;
  onSaved: (id: string) => void;
};

const MAX_TOTAL = 100_000;

export const BookDialog = ({ book, item, defaultTitle = '', defaultFormat = 'PAPER', onClose, onSaved }: Props) => {
  const today = processToday();
  const [title, setTitle] = useState(book?.title ?? item?.title ?? defaultTitle);
  const [author, setAuthor] = useState(book?.author ?? item?.author ?? '');
  const [publisher, setPublisher] = useState(book?.publisher ?? item?.publisher ?? '');
  const [format, setFormat] = useState(book?.format ?? defaultFormat);
  const [unit, setUnit] = useState<Book['progressUnit']>(
    book?.progressUnit ?? BOOK_FORMATS.find(({ value }) => value === defaultFormat)!.unit,
  );
  const [totalText, setTotalText] = useState((book?.total ?? item?.total)?.toString() ?? '');
  const [status, setStatus] = useState<Book['status']>(book?.status ?? 'PLANNED');
  const [startedOn, setStartedOn] = useState(book?.startedOn ?? null);
  const [startedTime, setStartedTime] = useState(book?.startedTime ?? null);
  const [finishedOn, setFinishedOn] = useState(book?.finishedOn ?? today);
  const [genre, setGenre] = useState(book?.genre ?? null);
  const [genreState, setGenreState] = useState<'loading' | 'found' | 'failed' | null>(item?.isbn13 ? 'loading' : null);
  const [goal, setGoal] = useState(book?.goal ?? null);
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingFinish, setIsTypingFinish] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  // 검색 결과에는 장르가 없어서 ISBN으로 따로 찾는다
  useEffect(() => {
    if (!item?.isbn13) return;
    const processGenre = async () => {
      const response = await fetch(`/api/books/genre?isbn=${item.isbn13}`).catch(() => null);
      const found: Book['genre'] = response?.ok ? (await response.json()).genre : null;
      // 찾는 동안 직접 고른 장르는 바꾸지 않는다
      setGenre((picked) => picked ?? found);
      setGenreState((state) => state && (found ? 'found' : 'failed'));
    };
    void processGenre();
  }, [item?.isbn13]);

  const total = totalText.trim() ? Number(totalText.replaceAll(',', '')) : null;
  // 남긴 기록의 뜻이 달라지지 않게 기록 단위는 그대로 둔다
  const isUnitFixed = !!book && (book.position > 0 || book.notes.some(({ position }) => position !== null));
  const isTotalWrong = total !== null && !(Number.isInteger(total) && total > 0 && total <= MAX_TOTAL);
  const startShown = startedOn ?? (status === 'READING' ? today : null);
  const isFinished = status === 'FINISHED';

  const processDateMessage = () => {
    if (status === 'PLANNED') return '';
    if ((startShown && startShown > today) || (isFinished && finishedOn > today)) return '오늘까지의 날짜로 골라 주세요.';
    if (startShown === today && startedTime && startedTime > processNowTime())
      return '아직 오지 않은 시각이에요. 지금보다 앞선 시각을 골라 주세요.';
    return isFinished && startShown && finishedOn < startShown ? '다 읽은 날을 시작한 날과 같거나 뒤로 골라 주세요.' : '';
  };
  const processInputMessage = () => {
    if (isTotalWrong) return '전체 분량은 320처럼 숫자로 써 주세요.';
    if (book && total !== null && unit !== 'PERCENT' && total < book.position) {
      return `이미 ${book.position}${TOTAL_UNITS[unit]}까지 읽었어요. 전체 분량을 그 이상으로 써 주세요.`;
    }
    return processDateMessage();
  };
  const inputMessage = processInputMessage();
  const canSave = !isSending && !!title.trim() && !inputMessage && !isTypingStart && !isTypingFinish;

  const handleFormat = (value: (typeof BOOK_FORMATS)[number]) => {
    if (isUnitFixed) return setFormat(value.value);
    // 쪽수를 분이나 회차로 잘못 저장하지 않게, 세는 단위가 달라지면 비운다
    if (TOTAL_UNITS[value.unit] !== TOTAL_UNITS[unit]) setTotalText('');
    setFormat(value.value);
    setUnit(value.unit);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setIsSending(true);
    const body = {
      title,
      author,
      publisher,
      genre,
      format,
      progressUnit: unit,
      total,
      status,
      goalId: goal?.id ?? null,
      ...(status !== 'PLANNED' && { startedOn: startShown, startedTime }),
      ...(isFinished && { finishedOn }),
      ...(item && { isbn13: item.isbn13, coverUrl: item.coverUrl, sourceUrl: item.sourceUrl }),
    };
    const response = await processBookRequest(book ? 'PATCH' : 'POST', book && `/${book.id}`, body);
    if (response?.ok) return onSaved(book ? book.id : (await response.json()).id);
    // 다른 기기에서 먼저 추가했으면 그 책을 연다
    if (response?.status === 409) return onSaved((await response.json()).id);
    setMessage(
      response?.status === 404
        ? '이미 삭제한 책이에요. 창을 닫고 서재로 돌아가 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          if (!book && !item) return;
          // 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{book ? '책 수정' : '서재에 추가'}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          {item ? (
            <div className="flex gap-3">
              <BookCover title={item.title} coverUrl={item.coverUrl} className="w-16" />
              <div className="grid min-w-0 content-center gap-0.5">
                <p className="text-lg leading-snug font-semibold wrap-anywhere">{item.title}</p>
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {[item.author, item.publisher].filter(Boolean).join(', ')}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-2">
              <Input
                aria-label="제목"
                placeholder="제목"
                autoComplete="off"
                maxLength={300}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="text-lg font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  aria-label="저자 (선택)"
                  placeholder="저자 (선택)"
                  autoComplete="off"
                  maxLength={300}
                  value={author}
                  onChange={(event) => setAuthor(event.target.value)}
                />
                <Input
                  aria-label="출판사 (선택)"
                  placeholder="출판사 (선택)"
                  autoComplete="off"
                  maxLength={300}
                  value={publisher}
                  onChange={(event) => setPublisher(event.target.value)}
                />
              </div>
            </div>
          )}
          <fieldset className="grid grid-cols-4 gap-1">
            <legend className="mb-1 text-sm text-muted-foreground">책 종류</legend>
            {BOOK_FORMATS.filter(
              ({ value, unit: formatUnit }) => !isUnitFixed || formatUnit === unit || (value === 'EBOOK' && unit === 'PAGE'),
            ).map((option) => (
              <label key={option.value} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="book-format"
                  className="sr-only"
                  checked={format === option.value}
                  onChange={() => handleFormat(option)}
                />
                {option.label}
              </label>
            ))}
          </fieldset>
          {format === 'EBOOK' && !isUnitFixed && (
            <fieldset className="grid grid-cols-2 gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">읽은 위치를 적는 방법</legend>
              {(['PERCENT', 'PAGE'] as const).map((value) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="book-unit"
                    className="sr-only"
                    checked={unit === value}
                    onChange={() => setUnit(value)}
                  />
                  {value === 'PERCENT' ? '진행률(%)' : '쪽수'}
                </label>
              ))}
            </fieldset>
          )}
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">장르 (선택)</span>
            <select
              value={genre ?? ''}
              onChange={(event) => {
                setGenre(BOOK_GENRES.find(({ value }) => value === event.target.value)?.value ?? null);
                setGenreState(null);
              }}
              className="h-12 cursor-pointer rounded-md border border-input bg-card px-3 outline-ring focus-visible:outline-3"
            >
              <option value="">기타</option>
              {BOOK_GENRES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {genreState && (
              <span role="status" className="text-sm text-muted-foreground">
                {
                  {
                    loading: '장르를 찾는 중이에요',
                    found: '국립중앙도서관의 분류로 골랐어요. 다르면 바꿔 주세요.',
                    failed: '장르를 찾지 못했어요. 직접 골라 주세요.',
                  }[genreState]
                }
              </span>
            )}
          </label>
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">전체 분량 (선택)</span>
            <span className="flex items-center gap-2">
              <Input
                inputMode="numeric"
                autoComplete="off"
                maxLength={7}
                value={totalText}
                onChange={(event) => setTotalText(event.target.value)}
                className="w-28 tabular-nums"
              />
              {TOTAL_UNITS[unit]}
            </span>
          </label>
          <fieldset className="grid grid-cols-3 gap-1">
            <legend className="mb-1 text-sm text-muted-foreground">상태</legend>
            {BOOK_STATUSES.map(({ value, label }) => (
              <label key={value} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="book-status"
                  className="sr-only"
                  checked={status === value}
                  onChange={() => {
                    setStatus(value);
                    // 지금 읽기 시작한 책이면 시각도 지금으로 채운다
                    if (value === 'READING' && !startedOn) setStartedTime(processNowTime());
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
          {status !== 'PLANNED' && (
            <dl className="flex flex-wrap gap-x-2 gap-y-4">
              <div className="grid content-start gap-1">
                <dt className="text-sm text-muted-foreground">시작한 날{status !== 'READING' && ' (선택)'}</dt>
                <dd>
                  <DatePicker
                    name="시작한 날"
                    date={startShown}
                    text={startShown ?? '날짜 없음'}
                    shortcuts={[]}
                    canClear={status !== 'READING'}
                    onChange={setStartedOn}
                    onTyping={setIsTypingStart}
                  />
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="text-sm text-muted-foreground">시각 (선택)</dt>
                <dd>
                  <TimeInput time={startedTime} onChange={setStartedTime} />
                </dd>
              </div>
              {isFinished && (
                <div className="grid content-start gap-1">
                  <dt className="text-sm text-muted-foreground">다 읽은 날</dt>
                  <dd>
                    <DatePicker
                      name="다 읽은 날"
                      date={finishedOn}
                      text={finishedOn}
                      shortcuts={[]}
                      onChange={(date) => date && setFinishedOn(date)}
                      onTyping={setIsTypingFinish}
                    />
                  </dd>
                </div>
              )}
            </dl>
          )}
          <div className="grid justify-items-start gap-1">
            <p className="text-sm text-muted-foreground">이 책이 돕는 프로젝트 (선택)</p>
            <GoalPicker goal={goal} onChange={(picked) => setGoal(picked)} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {inputMessage || message}
          </p>
          <Button type="submit" disabled={!canSave}>
            {book ? '바꾼 내용 저장' : '서재에 추가'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
