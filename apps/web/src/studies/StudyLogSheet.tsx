import { type FormEvent, useState } from 'react';
import { CircleCheck, CirclePause, CircleX } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { MarkdownField } from '@/components/MarkdownField';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { PENDING_TEXT, processCancel, processSend } from '@/offline';
import { DatePicker } from '@/tasks/DatePicker';
import type { NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import { processVibrate } from '@/vibration';
import { MAX_TOTAL, processCount, processLink, processRangeText, processStudyRequest, STUDY_STATUSES, type Study, type StudyLog } from './study';

type Props = {
  study: Study;
  /** 고칠 기록. 없으면 새로 적는다 */
  log?: StudyLog;
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const MAX_MEMO_LENGTH = 1000;
const ACTIONS = [
  { status: 'DROPPED', label: '그만두기', notice: '그만둔 공부로 옮겼어요.', Icon: CircleX },
  { status: 'PAUSED', label: '잠시 중단', notice: '잠시 중단했어요. 언제든 이어서 할 수 있어요.', Icon: CirclePause },
  { status: 'DONE', label: '공부 끝내기', notice: '공부를 끝냈어요!', Icon: CircleCheck },
] as const;

export const StudyLogSheet = ({ study, log, onClose, onChanged }: Props) => {
  const today = processToday();
  const limit = study.total ?? MAX_TOTAL;
  // 끝까지 했으면 이어서 할 번호가 없다
  const nextText = study.position < limit ? `${study.position + 1}` : '';
  const [startText, setStartText] = useState(log ? (log.startValue?.toString() ?? '') : nextText);
  const [endText, setEndText] = useState(log?.endValue?.toString() ?? '');
  const [memo, setMemo] = useState(log?.memo ?? '');
  const [noteText, setNoteText] = useState(log?.noteUrl ?? '');
  const [date, setDate] = useState(log?.date ?? today);
  const [isTypingDate, setIsTypingDate] = useState(false);
  /** 비운 채 저장을 눌렀는지. 그 뒤부터 무엇을 써야 하는지 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const end = processCount(endText);
  // 끝을 비우면 시작에 채워 둔 번호는 쓰지 않는다
  const start = end === null ? null : processCount(startText);
  const noteUrl = processLink(noteText);
  const isEmpty = end === null && !memo.trim() && !noteText.trim();
  const isChanged = endText !== (log?.endValue?.toString() ?? '') || memo !== (log?.memo ?? '') || noteText !== (log?.noteUrl ?? '');

  const processRangeError = () => {
    if (isTried && isEmpty) return '진도, 메모, 정리 링크 중 하나는 써 주세요.';
    if (end === null) return '';
    if (start === null) return '어디부터 했는지도 써 주세요.';
    if (Number.isNaN(start) || Number.isNaN(end)) return '3처럼 1 이상의 숫자로 써 주세요.';
    if (Math.max(start, end) > limit) return `${limit}${study.unit}까지 쓸 수 있어요.`;
    return end < start ? '끝을 시작과 같거나 크게 써 주세요.' : '';
  };
  const rangeError = processRangeError();
  const isFuture = date > today;
  const canSave = !isSending && !isTypingDate && !isFuture && noteUrl !== undefined && (!rangeError || isEmpty);

  /** logId는 방금 쓴 기록, pendingId는 연결이 안 돼 기기에 저장한 기록. 상태만 바꿨으면 logId가 없다 */
  const handleUndo = async (logId?: string, pendingId?: string) => {
    if (pendingId && processCancel(pendingId)) return onChanged({ text: '되돌렸어요.' });
    const { status, startOn, doneOn } = study;
    const deleted = logId ? await processStudyRequest('DELETE', `/${study.id}/logs/${logId}`) : null;
    const response =
      !logId || deleted?.ok ? await processStudyRequest('PATCH', `/${study.id}`, { status, startOn, doneOn }) : null;
    onChanged({ text: response?.ok ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
  };

  const processSave = async (notice: string, status?: Study['status']) => {
    if (memo.length > MAX_MEMO_LENGTH) return processFocusMissing();
    setIsSending(true);
    setMessage('');
    const body = { date, startValue: start, endValue: end, memo, noteUrl };
    // 쓴 것이 없으면 상태만 바꾼다
    const response = log
      ? await processStudyRequest('PATCH', `/${study.id}/logs/${log.id}`, body)
      : isEmpty
        ? await processSend('PATCH', `/api/studies/${study.id}`, {
            body: { status, doneOn: status === 'DONE' ? today : null },
            label: `‘${study.title}’ ${STUDY_STATUSES.find(({ value }) => value === status)!.label}`,
          })
        : await processSend('POST', `/api/studies/${study.id}/logs`, {
            body: { ...body, status },
            label: `‘${study.title}’ ${end === null ? '공부 기록' : processRangeText({ startValue: start, endValue: end }, study.unit)}`,
          });
    if (response?.ok) {
      const isPending = response.status === 202;
      const id: string | undefined = isPending || (!log && !isEmpty) ? (await response.json()).id : undefined;
      processVibrate('check');
      onClose();
      return onChanged({
        hasRaccoon: status === 'DONE',
        text: isPending ? `${notice} ${PENDING_TEXT}` : notice,
        onUndo: log ? undefined : () => handleUndo(isEmpty ? undefined : id, isPending ? id : undefined),
      });
    }
    setMessage(
      response?.status === 404 || response?.status === 400
        ? '다른 기기에서 공부가 바뀌었어요. 쓴 내용을 복사한 뒤 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    );
    setIsSending(false);
  };

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSave) return;
    if (isEmpty) {
      setIsTried(true);
      return processFocusMissing();
    }
    const range = end !== null && processRangeText({ startValue: start, endValue: end }, study.unit);
    void processSave(log ? '바꾼 내용을 저장했어요.' : range ? `${range} 기록했어요.` : '공부한 날을 기록했어요.');
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        onInteractOutside={(event) => {
          // 쓰던 내용이 바깥을 잘못 눌러 사라지지 않게 한다
          if (isChanged) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (processIsSaveKey(event)) handleSubmit();
        }}
      >
        <div className="min-w-0">
          <SheetTitle>{log ? '공부 기록 수정' : '어디까지 공부했나요?'}</SheetTitle>
          <p className="truncate text-muted-foreground">{study.title}</p>
        </div>
        {!log && (
          <div className="grid grid-cols-3 gap-2">
            {ACTIONS.map(({ status, label, notice, Icon }) => (
              <Button
                key={status}
                type="button"
                variant="outline"
                disabled={!canSave}
                onClick={() => processSave(notice, status)}
                className={`h-20 flex-col gap-1.5 px-1 has-[>svg]:px-1 ${status === 'DONE' ? 'border-primary font-semibold text-primary' : ''}`}
              >
                <Icon aria-hidden="true" className="size-7" />
                {label}
              </Button>
            ))}
          </div>
        )}
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="grid gap-1">
            <div className="flex items-end gap-2">
              <label className="grid min-w-0 flex-1 gap-1">
                <span className="text-sm text-muted-foreground">시작</span>
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  value={startText}
                  onChange={(event) => setStartText(event.target.value)}
                  className="h-16 text-3xl font-semibold tabular-nums"
                />
              </label>
              <span aria-hidden="true" className="flex h-16 items-center">
                ~
              </span>
              <label className="grid min-w-0 flex-1 gap-1">
                <span className="text-sm text-muted-foreground">끝</span>
                <Input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  aria-invalid={!!rangeError || undefined}
                  aria-describedby="study-range-hint study-range-error"
                  value={endText}
                  onChange={(event) => setEndText(event.target.value)}
                  className="h-16 text-3xl font-semibold tabular-nums"
                />
              </label>
              <span className="flex h-16 shrink-0 items-center">{study.unit}</span>
            </div>
            <FieldError id="study-range-error" text={rangeError} />
            <p id="study-range-hint" className="text-sm text-muted-foreground">
              다 끝내지 못했으면 ‘끝’을 비우고 메모만 남겨도 돼요.
            </p>
          </div>
          <div className="grid min-w-0 gap-1">
            <span className="text-sm text-muted-foreground">메모 (선택)</span>
            <MarkdownField
              name="메모"
              placeholder={study.type === 'TEXTBOOK' ? '예: 1장 1~40쪽, 배운 것' : '배운 것이나 다음에 볼 것'}
              maxLength={MAX_MEMO_LENGTH}
              value={memo}
              onChange={setMemo}
            />
          </div>
          <div className="grid gap-1">
            <label htmlFor="study-log-note" className="text-sm text-muted-foreground">
              정리 링크 (선택)
            </label>
            <Input
              id="study-log-note"
              inputMode="url"
              autoComplete="off"
              aria-invalid={noteUrl === undefined || undefined}
              aria-describedby="study-log-note-error"
              placeholder="GitHub이나 노션 주소"
              maxLength={1900}
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
            />
            <FieldError id="study-log-note-error" text={noteUrl === undefined && 'github.com/내계정처럼 주소를 써 주세요.'} />
          </div>
          <div className="grid content-start gap-1">
            <span className="text-sm text-muted-foreground">공부한 날</span>
            <DatePicker
              name="공부한 날"
              date={date}
              text={date}
              shortcuts={[{ label: '오늘', value: today }]}
              onChange={(picked) => picked && setDate(picked)}
              onTyping={setIsTypingDate}
            />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {isFuture ? '오늘까지의 날짜로 골라 주세요.' : message}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              닫기
            </Button>
            <Button type="submit" disabled={!canSave} aria-keyshortcuts={SAVE_KEYS}>
              {log ? '바꾼 내용 저장' : '기록 저장'}
              <SaveShortcut />
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
