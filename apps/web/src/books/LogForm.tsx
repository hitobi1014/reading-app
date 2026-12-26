import { type FormEvent, useState } from 'react';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { NoticeContent } from '@/tasks/Notice';
import { processAddDays, processToday } from '@/tasks/task';
import { type Book, POSITION_UNITS, processBookRequest, processPosition, processPositionError } from './book';

type Props = {
  book: Book;
  /** 기록을 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

/** 지금까지 읽은 위치 하나만 적으면, 지난 위치부터 읽은 것으로 기록한다 */
export const LogForm = ({ book, onChanged }: Props) => {
  const [startText, setStartText] = useState('0');
  const [endText, setEndText] = useState('');
  const [isYesterday, setIsYesterday] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const isFirst = book.position === 0;
  const unit = POSITION_UNITS[book.progressUnit];
  const start = isFirst ? processPosition(startText) : book.position;
  const end = processPosition(endText);
  const error = endText.trim() ? processPositionError(book, start, end) : '';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!endText.trim() || error || isSending) return;
    setIsSending(true);
    const date = isYesterday ? processAddDays(processToday(), -1) : processToday();
    const response = await processBookRequest('POST', `/${book.id}/logs`, { date, startValue: start, endValue: end });
    setIsSending(false);
    if (!response?.ok) {
      return onChanged({
        text:
          response?.status === 409
            ? '다른 기기에서 이미 기록했어요. 지금 위치를 확인하고 다시 써 주세요.'
            : '기록하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
      });
    }
    const { id }: { id: string } = await response.json();
    setEndText('');
    setIsYesterday(false);
    onChanged({
      text: `${end}${unit}까지 기록했어요.`,
      onUndo: async () => {
        const undone = await processBookRequest('DELETE', `/${book.id}/logs/${id}`);
        onChanged({ text: undone?.ok ? '기록을 지웠어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {isFirst && (
          <label className="flex items-center gap-2">
            <Input
              inputMode="numeric"
              autoComplete="off"
              maxLength={7}
              value={startText}
              onChange={(event) => setStartText(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              className="w-20 tabular-nums"
            />
            {unit}부터
          </label>
        )}
        <label className="flex items-center gap-2">
          <Input
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            placeholder={isFirst ? '' : book.position.toString()}
            aria-invalid={!!error || undefined}
            value={endText}
            onChange={(event) => setEndText(event.target.value)}
            className="w-24 text-lg font-semibold tabular-nums"
          />
          {unit}까지
        </label>
      </div>
      <div className="flex gap-2">
        <fieldset className="grid grid-cols-2 gap-1">
          <legend className="sr-only">읽은 날</legend>
          {['오늘', '어제'].map((label, index) => (
            <label key={label} className={`${OPTION_CLASS} px-3`}>
              <input
                type="radio"
                name={`log-date-${book.id}`}
                className="sr-only"
                checked={isYesterday === !!index}
                onChange={() => setIsYesterday(!!index)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <Button type="submit" className="flex-1" disabled={!endText.trim() || !!error || isSending}>
          기록
        </Button>
      </div>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
    </form>
  );
};
