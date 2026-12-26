import { type FormEvent, useId, useState } from 'react';
import { BookCheck, BookX, CirclePause } from 'lucide-react';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { DatePicker } from '@/tasks/DatePicker';
import type { NoticeContent } from '@/tasks/Notice';
import { processAddDays, processToday } from '@/tasks/task';
import {
  type BookDetail,
  POSITION_UNITS,
  processBookRequest,
  processIsPositionText,
  processLimit,
  processPositionError,
  type ReadingLog,
} from './book';

type Props = {
  book: BookDetail;
  /** 고칠 기록. 없으면 지금까지 읽은 위치를 새로 적는다 */
  log?: ReadingLog;
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const ACTIONS = [
  { status: 'DROPPED', label: '그만 읽기', notice: '그만 읽은 책으로 옮겼어요.', Icon: BookX },
  { status: 'PAUSED', label: '잠시 중단', notice: '잠시 중단했어요. 언제든 이어 읽을 수 있어요.', Icon: CirclePause },
  { status: 'FINISHED', label: '완독했어요!', notice: '완독했어요!', Icon: BookCheck },
] as const;

export const LogSheet = ({ book, log, onClose, onChanged }: Props) => {
  const id = useId();
  const today = processToday();
  const yesterday = processAddDays(today, -1);
  const [startText, setStartText] = useState((log?.startValue ?? book.position).toString());
  const [endText, setEndText] = useState(log?.endValue.toString() ?? '');
  const [hourText, setHourText] = useState(log?.minutes && log.minutes >= 60 ? Math.floor(log.minutes / 60).toString() : '');
  const [minuteText, setMinuteText] = useState(log?.minutes && log.minutes % 60 ? (log.minutes % 60).toString() : '');
  const [date, setDate] = useState(log?.date ?? today);
  const [isOtherDay, setIsOtherDay] = useState(date !== today && date !== yesterday);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  const start = Number(startText);
  const end = endText ? Number(endText) : null;
  const minutes = Number(hourText) * 60 + Number(minuteText);
  // 이어 읽을 때는 지난 위치에서 시작하고, 첫 기록과 고칠 때만 시작 위치를 쓴다
  const hasStart = !!log || book.position === 0;

  const processCommonError = () => {
    if (minutes > 24 * 60) return '읽은 시간은 24시간까지 쓸 수 있어요.';
    return date > today ? '오늘이나 지난 날짜를 골라 주세요.' : '';
  };
  const processEndError = (value: number) => {
    const error = processPositionError(book, start, value);
    if (error) return error;
    const overlap = book.logs.find((item) => item.id !== log?.id && item.startValue < value && item.endValue > start);
    return overlap ? `${overlap.startValue}~${overlap.endValue}${unit} 기록과 겹쳐요. 겹치지 않게 써 주세요.` : '';
  };
  const commonError = processCommonError();
  const endError = end === null ? '' : processEndError(end);
  const isBlocked = !!commonError || isTypingDate || isSending;

  const handleUndo = async (logId?: string) => {
    const { status, startedOn, finishedOn } = book;
    const response = await processBookRequest('PATCH', `/${book.id}`, { status, startedOn, finishedOn });
    const isUndone = response?.ok && (!logId || (await processBookRequest('DELETE', `/${book.id}/logs/${logId}`))?.ok);
    onChanged({ text: isUndone ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
  };

  const processSave = async (notice: string, value: number | null, status?: BookDetail['status']) => {
    setIsSending(true);
    setMessage('');
    const values = { date, startValue: start, endValue: value, minutes: minutes || null };
    // 쓴 위치가 없으면 상태만 바꾼다
    const response =
      value === null
        ? await processBookRequest('PATCH', `/${book.id}`, { status, ...(status === 'FINISHED' && { finishedOn: date }) })
        : await processBookRequest(log ? 'PATCH' : 'POST', `/${book.id}/logs${log ? `/${log.id}` : ''}`, { ...values, status });
    if (response?.ok) {
      const logId: string | undefined = value !== null && !log ? (await response.json()).id : undefined;
      onClose();
      return onChanged({ text: notice, onUndo: log ? undefined : () => handleUndo(logId) });
    }
    setMessage(
      response?.status === 404 || response?.status === 409
        ? '다른 기기에서 기록이 바뀌었어요. 창을 닫고 새로고침해 주세요.'
        : response?.status === 400
          ? '저장하지 못했어요. 읽은 날이 시작한 날보다 앞서지 않는지 확인해 주세요.'
          : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    );
    setIsSending(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (end === null || endError || isBlocked) return;
    void processSave(log ? '바꾼 내용을 저장했어요.' : `${end}${unit}까지 기록했어요.`, end);
  };

  const handleAction = ({ status, notice }: (typeof ACTIONS)[number]) => {
    // 완독이면 남은 곳까지 모두 읽은 것으로 기록한다
    if (status === 'FINISHED' && limit) return processSave(notice, limit > book.position ? limit : null, status);
    return processSave(notice, end, status);
  };

  const processNumberInput = (text: string, onChange: (text: string) => void) =>
    processIsPositionText(text) ? onChange(text) : null;

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined}>
        <div className="flex items-start justify-between gap-2">
          <SheetTitle className="min-h-12 content-center">{log ? '독서 기록 수정' : '어디까지 읽었나요?'}</SheetTitle>
          {!log && (
            <div className="-mr-2 flex">
              {ACTIONS.map((action) => (
                <button
                  key={action.status}
                  type="button"
                  disabled={isBlocked || (!!endError && !(action.status === 'FINISHED' && limit))}
                  onClick={() => handleAction(action)}
                  className={`grid min-h-14 justify-items-center gap-1 rounded-md px-2 py-1.5 text-xs whitespace-nowrap outline-ring hover:bg-accent focus-visible:outline-3 disabled:opacity-50 ${action.status === 'FINISHED' ? 'font-semibold text-primary' : 'text-muted-foreground'}`}
                >
                  <action.Icon aria-hidden="true" className="size-6" />
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-5">
          <div className="grid gap-2">
            <label className="flex items-center gap-2 text-xl">
              <span className="sr-only">읽은 위치</span>
              <Input
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                placeholder={book.position.toString()}
                aria-invalid={!!endError || undefined}
                value={endText}
                onChange={(event) => processNumberInput(event.target.value, setEndText)}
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
            {hasStart && (
              <label className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">시작 위치</span>
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  value={startText}
                  onChange={(event) => processNumberInput(event.target.value, setStartText)}
                  onFocus={(event) => event.currentTarget.select()}
                  className="w-24 tabular-nums"
                />
                {unit}
              </label>
            )}
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {endError}
            </p>
          </div>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm text-muted-foreground">읽은 시간 (선택)</legend>
            <div className="flex gap-4">
              {[
                { label: '시간', text: hourText, onChange: setHourText },
                { label: '분', text: minuteText, onChange: setMinuteText },
              ].map(({ label, text, onChange }) => (
                <label key={label} className="flex items-center gap-2">
                  <Input
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0"
                    value={text}
                    onChange={(event) => /^\d{0,3}$/.test(event.target.value) && onChange(event.target.value)}
                    className="w-20 tabular-nums"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm text-muted-foreground">읽은 날</legend>
            <div className="grid grid-cols-3 gap-1">
              {[
                { label: '오늘', value: today },
                { label: '어제', value: yesterday },
                { label: '다른 날', value: null },
              ].map(({ label, value }) => (
                <label key={label} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name={id}
                    className="sr-only"
                    checked={value ? !isOtherDay && date === value : isOtherDay}
                    onChange={() => {
                      setIsOtherDay(!value);
                      setIsTypingDate(false);
                      if (value) setDate(value);
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
            {isOtherDay && (
              <DatePicker
                name="읽은 날"
                date={date}
                text={date}
                shortcuts={[]}
                onChange={(picked) => picked && setDate(picked)}
                onTyping={setIsTypingDate}
              />
            )}
          </fieldset>
          <p role="alert" className="text-destructive empty:hidden">
            {commonError || message}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              닫기
            </Button>
            <Button type="submit" disabled={end === null || !!endError || isBlocked}>
              {log ? '바꾼 내용 저장' : '기록 저장'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
