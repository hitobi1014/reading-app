import { useState } from 'react';
import { ko } from 'react-day-picker/locale/ko';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { processLongDate } from '@/goals/goal';
import type { NoticeContent } from '@/tasks/Notice';
import { processCalendarDate, processDateValue, processToday } from '@/tasks/task';
import { type Book, processBookRequest, processNowTime } from './book';
import { TimeInput } from '@/components/TimeInput';

type Props = {
  book: Book;
  onClose: () => void;
  /** 읽기 시작한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
  /** 완독한 책을 다시 읽을 때만 준다. 새 회차를 만든 뒤에 onChanged 대신 부른다 */
  onReread?: (id: string) => void;
};

/** 언제부터 읽었는지 고르고, 읽을 예정인 책이나 다시 읽을 책을 시작한다 */
export const StartSheet = ({ book, onClose, onChanged, onReread }: Props) => {
  const today = processToday();
  const [startedOn, setStartedOn] = useState(today);
  const [startedTime, setStartedTime] = useState<string | null>(processNowTime);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const isFuture = startedOn === today && !!startedTime && startedTime > processNowTime();

  const handleStart = async () => {
    setIsSending(true);
    const response = onReread
      ? await processBookRequest('POST', `/${book.id}/reread`, { startedOn, startedTime })
      : await processBookRequest('PATCH', `/${book.id}`, { status: 'READING', startedOn, startedTime });
    if (!response?.ok) {
      setMessage(
        response?.status === 409
          ? '다른 기기에서 이미 다시 읽기 시작했어요. 창을 닫고 새로고침해 주세요.'
          : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
      );
      return setIsSending(false);
    }
    onClose();
    if (onReread) return onReread((await response.json()).id);
    onChanged({
      text: '읽기 시작했어요.',
      onUndo: async () => {
        const undone = await processBookRequest('PATCH', `/${book.id}`, { status: 'PLANNED' });
        onChanged({ text: undone?.ok ? '읽을 예정으로 되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
      },
    });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // 폰에서 시각 고르기가 바로 열리지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <SheetTitle>언제부터 읽었나요?</SheetTitle>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-lg font-semibold">
            {processLongDate(startedOn)}
          </p>
          <TimeInput name="시작한 시각" time={startedTime} onChange={setStartedTime} />
        </div>
        <Calendar
          mode="single"
          locale={ko}
          weekStartsOn={1}
          today={processCalendarDate(today)}
          defaultMonth={processCalendarDate(today)}
          endMonth={processCalendarDate(today)}
          selected={processCalendarDate(startedOn)}
          onSelect={(_, day) => setStartedOn(processDateValue(day))}
          disabled={(day) => processDateValue(day) > today}
          className="w-full rounded-md border bg-card p-3"
        />
        <p role="alert" className="text-destructive empty:hidden">
          {isFuture ? '아직 오지 않은 시각이에요. 지금보다 앞선 시각을 골라 주세요.' : message}
        </p>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            닫기
          </Button>
          <Button type="button" disabled={isSending || isFuture} onClick={handleStart}>
            {onReread ? `${book.round + 1}회차 시작` : '읽기 시작'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};
