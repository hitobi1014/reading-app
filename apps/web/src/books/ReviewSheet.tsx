import { type FormEvent, useState } from 'react';
import { processFocusMissing } from '@/components/FieldError';
import { MarkdownField } from '@/components/MarkdownField';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import type { NoticeContent } from '@/tasks/Notice';
import { processVibrate } from '@/vibration';
import { type Book, processBookRequest } from './book';
import { Moons } from './Moons';

type Props = {
  book: Book;
  /** 방금 완독해서 열었는지 */
  isJustFinished: boolean;
  /** 저장하지 않고 닫을 때 부른다 */
  onClose: () => void;
  /** 저장한 뒤에 부른다. 창을 닫고, 새로 불러오고, 결과를 알려야 한다 */
  onSaved: (notice: NoticeContent) => void;
};

const RATINGS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const MAX_SHORT_REVIEW_LENGTH = 100;
const MAX_LONG_REVIEW_LENGTH = 10_000;

export const ReviewSheet = ({ book, isJustFinished, onClose, onSaved }: Props) => {
  const [rating, setRating] = useState(book.rating);
  const [shortReview, setShortReview] = useState(book.shortReview ?? '');
  const [longReview, setLongReview] = useState(book.longReview ?? '');
  const [isLongShown, setIsLongShown] = useState(!!book.longReview);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const isChanged = rating !== book.rating || shortReview !== (book.shortReview ?? '') || longReview !== (book.longReview ?? '');
  const canSave = isChanged && !isSending;

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSave) return;
    if (longReview.length > MAX_LONG_REVIEW_LENGTH) return processFocusMissing();
    setIsSending(true);
    setMessage('');
    const response = await processBookRequest('PATCH', `/${book.id}`, { rating, shortReview, longReview });
    if (response?.ok) return onSaved({ text: '후기를 저장했어요.' });
    setMessage(
      response?.status === 404
        ? '다른 기기에서 삭제한 책이에요. 쓴 글을 복사한 뒤 창을 닫아 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        onInteractOutside={(event) => {
          // 쓰던 글이 바깥을 잘못 눌러 사라지지 않게 한다
          if (isChanged) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (processIsSaveKey(event)) void handleSubmit();
        }}
      >
        <div className="min-w-0">
          <SheetTitle>{isJustFinished ? '완독했어요! 어땠나요?' : '완독 후기'}</SheetTitle>
          <p className="truncate text-muted-foreground">{book.title}</p>
        </div>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="flex items-center gap-3">
            <fieldset className="relative min-w-0 flex-1 rounded-md outline-ring has-focus-visible:outline-3 sm:max-w-80">
              <legend className="sr-only">별점</legend>
              <Moons rating={rating} />
              {/* 달의 왼쪽 반을 누르면 0.5점, 오른쪽 반을 누르면 1점이다. 가장 낮은 점수가 1점이라 첫 달은 나누지 않는다 */}
              <div className="absolute inset-0 grid grid-cols-10">
                {RATINGS.map((value) => (
                  <label key={value} className="cursor-pointer first:col-span-2">
                    <input
                      type="radio"
                      name="rating"
                      className="sr-only"
                      checked={rating === value}
                      onChange={() => {
                        setRating(value);
                        processVibrate('add');
                      }}
                    />
                    <span className="sr-only">{value}점</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <span className="w-12 shrink-0 text-xl font-semibold tabular-nums">{rating && `${rating}점`}</span>
          </div>
          <Input
            aria-label="한 줄 평"
            placeholder="한 줄 평"
            autoComplete="off"
            maxLength={MAX_SHORT_REVIEW_LENGTH}
            value={shortReview}
            onChange={(event) => setShortReview(event.target.value)}
          />
          {isLongShown ? (
            <MarkdownField
              autoFocus={!book.longReview}
              name="긴 후기"
              placeholder="자세한 감상"
              maxLength={MAX_LONG_REVIEW_LENGTH}
              value={longReview}
              onChange={setLongReview}
            />
          ) : (
            <Button type="button" variant="ghost" className="justify-self-start" onClick={() => setIsLongShown(true)}>
              긴 후기도 쓰기
            </Button>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {isJustFinished ? '나중에 쓰기' : '닫기'}
            </Button>
            <Button type="submit" disabled={!canSave} aria-keyshortcuts={SAVE_KEYS}>
              후기 저장
              <SaveShortcut />
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
