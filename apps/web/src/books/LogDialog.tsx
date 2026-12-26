import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { processToday } from '@/tasks/task';
import {
  type BookDetail,
  POSITION_UNITS,
  processBookRequest,
  processPosition,
  processPositionError,
  type ReadingLog,
} from './book';

type Props = { book: BookDetail; log: ReadingLog; onClose: () => void; onSaved: () => void };

export const LogDialog = ({ book, log, onClose, onSaved }: Props) => {
  const [startText, setStartText] = useState(log.startValue.toString());
  const [endText, setEndText] = useState(log.endValue.toString());
  const [date, setDate] = useState(log.date);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const unit = POSITION_UNITS[book.progressUnit];
  const start = processPosition(startText);
  const end = processPosition(endText);
  const overlap = book.logs.find(({ id, startValue, endValue }) => id !== log.id && startValue < end! && endValue > start!);

  const processError = () => {
    const error = processPositionError(book, start, end);
    if (error) return error;
    if (overlap) return `${overlap.startValue}~${overlap.endValue}${unit} 기록과 겹쳐요. 겹치지 않게 써 주세요.`;
    return date > processToday() ? '오늘이나 지난 날짜를 골라 주세요.' : '';
  };
  const error = processError();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (error || isTypingDate || isSending) return;
    setIsSending(true);
    const response = await processBookRequest('PATCH', `/${book.id}/logs/${log.id}`, { date, startValue: start, endValue: end });
    if (response?.ok) return onSaved();
    setMessage(
      response?.status === 404 || response?.status === 409
        ? '다른 기기에서 기록이 바뀌었어요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
        <DialogTitle>독서 기록 수정</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {[
              { label: `${unit}부터`, text: startText, onChange: setStartText },
              { label: `${unit}까지`, text: endText, onChange: setEndText },
            ].map(({ label, text, onChange }) => (
              <label key={label} className="flex items-center gap-2">
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={7}
                  value={text}
                  onChange={(event) => onChange(event.target.value)}
                  className="w-20 tabular-nums"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="grid gap-1">
            <span className="text-sm text-muted-foreground">읽은 날</span>
            <DatePicker
              name="읽은 날"
              date={date}
              text={date}
              shortcuts={[]}
              onChange={(picked) => picked && setDate(picked)}
              onTyping={setIsTypingDate}
            />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {error || message}
          </p>
          <Button type="submit" disabled={!!error || isTypingDate || isSending}>
            바꾼 내용 저장
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
