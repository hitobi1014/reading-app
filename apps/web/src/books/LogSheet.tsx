import { type FormEvent, useState } from 'react';
import { BookCheck, BookX, CirclePause } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { TimeInput } from '@/components/TimeInput';
import { DatePicker } from '@/tasks/DatePicker';
import type { NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import { PENDING_TEXT, processCancel, processSend } from '@/offline';
import { processVibrate } from '@/vibration';
import {
  type Book,
  BOOK_STATUSES,
  POSITION_UNITS,
  processBookRequest,
  processIsPositionText,
  processLimit,
  processNowTime,
  processPositionError,
  type ReadingLog,
} from './book';

type Props = {
  /** 새로 적을 때는 다른 기록이 필요 없다 */
  book: Book & { logs?: ReadingLog[] };
  /** 고칠 기록. 없으면 지금까지 읽은 위치를 지금 날짜와 시각으로 새로 적는다 */
  log?: ReadingLog;
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
  /** 완독으로 저장한 뒤에 onChanged 대신 부른다. 책장에 꽂고 후기 창을 열어야 한다 */
  onFinished: (notice: NoticeContent, canReview: boolean) => void;
};

const ACTIONS = [
  { status: 'DROPPED', label: '그만 읽기', notice: '그만 읽은 책으로 옮겼어요.', Icon: BookX },
  { status: 'PAUSED', label: '잠시 중단', notice: '잠시 중단했어요. 언제든 이어 읽을 수 있어요.', Icon: CirclePause },
  { status: 'FINISHED', label: '완독했어요!', notice: '완독했어요!', Icon: BookCheck },
] as const;

export const LogSheet = ({ book, log, onClose, onChanged, onFinished }: Props) => {
  const today = processToday();
  const [endText, setEndText] = useState(log?.endValue.toString() ?? '');
  const [date, setDate] = useState(log?.date ?? today);
  const [time, setTime] = useState(log?.time ?? null);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isTypingTime, setIsTypingTime] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  const start = log?.startValue ?? book.position;
  const end = endText ? Number(endText) : null;

  const processEndError = (value: number) => {
    const error = processPositionError(book, start, value);
    if (error) return error;
    const overlap = book.logs?.find((item) => item.id !== log?.id && item.startValue < value && item.endValue > start);
    return overlap ? `${overlap.startValue}~${overlap.endValue}${unit} 기록과 겹쳐요. 겹치지 않게 써 주세요.` : '';
  };
  const endError = end === null ? '' : processEndError(end);
  const isFuture = date > today || (date === today && !!time && time > processNowTime());

  /** logId는 새로 쓴 독서 기록, pendingId는 연결이 안 돼 기기에 저장한 기록 */
  const handleUndo = async (logId?: string, pendingId?: string) => {
    if (pendingId && processCancel(pendingId)) return onChanged({ text: '되돌렸어요.' });
    const { status, startedOn, finishedOn } = book;
    const response = await processBookRequest('PATCH', `/${book.id}`, { status, startedOn, finishedOn });
    const isUndone = response?.ok && (!logId || (await processBookRequest('DELETE', `/${book.id}/logs/${logId}`))?.ok);
    onChanged({ text: isUndone ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
  };

  const processSave = async (notice: string, value: number | null, status?: Book['status']) => {
    setIsSending(true);
    setMessage('');
    // 쓴 위치가 없으면 상태만 바꾼다
    const at = log ? { date, time } : { date: processToday(), time: processNowTime() };
    const body = { ...at, startValue: start, endValue: value, status };
    const response = log
      ? await processBookRequest('PATCH', `/${book.id}/logs/${log.id}`, body)
      : value === null
        ? await processSend('PATCH', `/api/books/${book.id}`, {
            body: { status, finishedOn: status === 'FINISHED' ? at.date : null },
            label: `‘${book.title}’ ${BOOK_STATUSES.find((item) => item.value === status)!.label}`,
          })
        : await processSend('POST', `/api/books/${book.id}/logs`, { body, label: `‘${book.title}’ ${value}${unit}까지` });
    if (response?.ok) {
      const isPending = response.status === 202;
      const id: string | undefined = isPending || (value !== null && !log) ? (await response.json()).id : undefined;
      const content = {
        text: isPending ? `${notice} ${PENDING_TEXT}` : notice,
        onUndo: log ? undefined : () => handleUndo(value === null ? undefined : id, isPending ? id : undefined),
      };
      processVibrate('check');
      onClose();
      // 후기는 인터넷이 있어야 저장할 수 있다
      return status === 'FINISHED' ? onFinished(content, !isPending) : onChanged(content);
    }
    setMessage(
      response?.status === 404 || response?.status === 409
        ? '다른 기기에서 기록이 바뀌었어요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    );
    setIsSending(false);
  };

  const isEndMissing = isTried && end === null;
  const canSave = !endError && !isFuture && !isTypingDate && !isTypingTime && !isSending;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    if (end === null) {
      setIsTried(true);
      return processFocusMissing();
    }
    void processSave(log ? '바꾼 내용을 저장했어요.' : `${end}${unit}까지 기록했어요.`, end);
  };

  const handleAction = ({ status, notice }: (typeof ACTIONS)[number]) => {
    // 완독이면 남은 곳까지 모두 읽은 것으로 기록한다
    if (status === 'FINISHED' && limit) return processSave(notice, limit > book.position ? limit : null, status);
    return processSave(notice, end, status);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined}>
        <div className="min-w-0">
          <SheetTitle>{log ? '독서 기록 수정' : '어디까지 읽었나요?'}</SheetTitle>
          <p className="truncate text-muted-foreground">{book.title}</p>
        </div>
        {!log && (
          <div className="grid grid-cols-3 gap-2">
            {ACTIONS.map((action) => (
              <Button
                key={action.status}
                type="button"
                variant="outline"
                disabled={isSending || (!!endError && !(action.status === 'FINISHED' && limit))}
                onClick={() => handleAction(action)}
                className={`h-20 flex-col gap-1.5 px-1 has-[>svg]:px-1 ${action.status === 'FINISHED' ? 'border-primary font-semibold text-primary' : ''}`}
              >
                <action.Icon aria-hidden="true" className="size-7" />
                {action.label}
              </Button>
            ))}
          </div>
        )}
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="grid gap-2">
            <label className="flex items-center gap-2 text-xl">
              <span className="sr-only">읽은 위치</span>
              <Input
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                placeholder={start.toString()}
                aria-invalid={!!endError || isEndMissing || undefined}
                aria-describedby="log-end-error"
                value={endText}
                onChange={(event) => processIsPositionText(event.target.value) && setEndText(event.target.value)}
                className="h-16 min-w-0 flex-1 text-3xl font-semibold tabular-nums"
              />
              {unit}
              {limit && book.progressUnit !== 'PERCENT' && (
                <span className="text-base text-muted-foreground">
                  / {limit}
                  {unit}
                </span>
              )}
            </label>
            <FieldError id="log-end-error" text={isEndMissing ? '읽은 위치를 입력해 주세요.' : endError} />
          </div>
          {log && (
            <div className="flex flex-wrap gap-x-2 gap-y-4">
              <div className="grid content-start gap-1">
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
              <div className="grid content-start gap-1">
                <span className="text-sm text-muted-foreground">시각 (선택)</span>
                <TimeInput name="읽은 시각" time={time} onChange={setTime} onTyping={setIsTypingTime} />
              </div>
            </div>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {isFuture ? '지금보다 앞선 날짜와 시각을 골라 주세요.' : message}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              닫기
            </Button>
            <Button type="submit" disabled={!canSave}>
              {log ? '바꾼 내용 저장' : '기록 저장'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
