import { type KeyboardEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { FoldButton } from '@/components/FoldButton';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/tasks/DatePicker';
import { DeleteButton } from '@/tasks/DeleteButton';
import { processAddDays, processDateText, processToday } from '@/tasks/task';
import { type Career, type CareerLog, processCareerRequest, processDefaultCareer, processDefaultWorkId } from './career';

type Props = {
  careers: Career[];
  /** 어느 경력에서 열었는지. 없으면 재직 중인 곳을 먼저 고른다 */
  careerId?: string;
  log?: CareerLog;
  onClose: () => void;
  onSaved: (text: string) => void;
};

const TEXTS = [
  { key: 'situation', label: '상황', placeholder: '무엇이 문제였나요?' },
  { key: 'solution', label: '해결', placeholder: '왜 그 방법을 골랐고, 어떻게 했나요?' },
  { key: 'result', label: '결과', placeholder: '예: 조회 시간 4.2초 → 0.8초' },
] as const;

const SELECT_CLASS =
  'h-12 w-full min-w-0 cursor-pointer rounded-md border border-input bg-card px-3 outline-ring focus-visible:outline-3';

export const CareerLogDialog = ({ careers, careerId: defaultCareerId, log, onClose, onSaved }: Props) => {
  const today = processToday();
  const defaultCareer = careers.find(({ id }) => id === defaultCareerId) ?? processDefaultCareer(careers) ?? careers[0];
  const [careerId, setCareerId] = useState(defaultCareer.id);
  const [workId, setWorkId] = useState(log ? log.workId : processDefaultWorkId(defaultCareer));
  const [title, setTitle] = useState(log?.title ?? '');
  const [date, setDate] = useState(log?.date ?? today);
  const [texts, setTexts] = useState({ situation: log?.situation ?? '', solution: log?.solution ?? '', result: log?.result ?? '' });
  const [isOpen, setIsOpen] = useState(!!log);
  const [isInResume, setIsInResume] = useState(log?.isInResume ?? false);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const career = careers.find(({ id }) => id === careerId)!;
  const isFuture = date > today;

  const processSave = async () => {
    if (isSending || isTypingDate || isFuture) return;
    if (!title.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const body = { careerId, workId, title, date, ...texts, isInResume };
    const response = await processCareerRequest(log ? 'PUT' : 'POST', log ? `/logs/${log.id}` : '/logs', body);
    if (response?.ok) return onSaved(log ? '바꾼 내용을 저장했어요.' : '한 일을 남겼어요.');
    setMessage(
      response?.status === 404 || response?.status === 400
        ? '다른 기기에서 경력이 바뀌었어요. 쓴 내용을 복사한 뒤 새로고침해 주세요.'
        : '저장하지 못했어요. 쓴 내용은 그대로 있으니 연결을 확인하고 다시 눌러 주세요.',
    );
    setIsSending(false);
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processCareerRequest('DELETE', `/logs/${log!.id}`);
    if (response?.ok || response?.status === 404) return onSaved('한 일을 삭제했어요.');
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  const handleCareer = (id: string) => {
    setCareerId(id);
    setWorkId(processDefaultWorkId(careers.find((item) => item.id === id)!));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    void processSave();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          if (!log) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{log ? '한 일 수정' : '한 일 남기기'}</DialogTitle>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void processSave();
          }}
          className="grid min-w-0 gap-4"
        >
          <div className="grid gap-1">
            <label htmlFor="career-log-title" className="text-sm text-muted-foreground">
              무엇을 했나요?
            </label>
            <Input
              id="career-log-title"
              aria-invalid={(isTried && !title.trim()) || undefined}
              aria-describedby="career-log-title-error"
              placeholder="예: 목록 조회 속도 개선"
              maxLength={200}
              autoComplete="off"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <FieldError id="career-log-title-error" text={isTried && !title.trim() && '한 일을 입력해 주세요.'} />
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-x-2 gap-y-4">
            <div className="grid content-start gap-1">
              <span className="text-sm text-muted-foreground">한 날</span>
              <DatePicker
                name="한 날"
                date={date}
                shortcuts={[
                  { label: '오늘', value: today },
                  { label: `어제 ${processDateText(processAddDays(today, -1))}`, value: processAddDays(today, -1) },
                ]}
                onChange={(value) => value && setDate(value)}
                onTyping={setIsTypingDate}
              />
            </div>
            <label className="grid min-w-0 content-start gap-1">
              <span className="text-sm text-muted-foreground">회사</span>
              <select value={careerId} onChange={(event) => handleCareer(event.target.value)} className={SELECT_CLASS}>
                {careers.map(({ id, company }) => (
                  <option key={id} value={id}>
                    {company}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {career.works.length > 0 && (
            <label className="grid min-w-0 gap-1">
              <span className="text-sm text-muted-foreground">맡은 프로젝트 (선택)</span>
              <select value={workId ?? ''} onChange={(event) => setWorkId(event.target.value || null)} className={SELECT_CLASS}>
                <option value="">연결 안 함</option>
                {career.works.map((work) => (
                  <option key={work.id} value={work.id}>
                    {work.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <FoldButton isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
            상황, 해결, 결과 (선택)
          </FoldButton>
          {isOpen &&
            TEXTS.map(({ key, label, placeholder }) => (
              <label key={key} className="grid gap-1">
                <span className="text-sm text-muted-foreground">{label}</span>
                <Textarea
                  placeholder={placeholder}
                  maxLength={2000}
                  value={texts[key]}
                  onChange={(event) => setTexts({ ...texts, [key]: event.target.value })}
                  className="max-h-[40dvh] min-h-19"
                />
                {key === 'result' && (
                  <span className="text-sm text-muted-foreground">
                    전과 후의 숫자를 함께 적어 두면 이력서에 쓰기 좋아요.
                  </span>
                )}
              </label>
            ))}
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isInResume}
              onChange={(event) => setIsInResume(event.target.checked)}
              className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
            />
            이력서에 넣기
          </label>
          <p className="text-sm text-muted-foreground">고객 정보나 회사 기밀은 적지 마세요.</p>
          <p role="alert" className="text-destructive empty:hidden">
            {isFuture ? '한 날은 오늘까지 고를 수 있어요.' : message}
          </p>
          <div className="flex flex-wrap justify-between gap-2">
            {log && <DeleteButton question="이 한 일을 삭제할까요? 되돌릴 수 없어요." isDisabled={isSending} onDelete={handleDelete} />}
            <Button type="submit" className="flex-1" disabled={isSending || isTypingDate || isFuture} aria-keyshortcuts={SAVE_KEYS}>
              {log ? '바꾼 내용 저장' : '한 일 저장'}
              <SaveShortcut />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
