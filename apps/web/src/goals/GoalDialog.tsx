import { type KeyboardEvent, useState } from 'react';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { DeleteButton } from '@/tasks/DeleteButton';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { processToday } from '@/tasks/task';
import { type Goal, GOAL_STATUSES, processAddMonths, processGoalRequest, processNumber } from './goal';

type Props = {
  /** 없으면 새 프로젝트를 추가한다 */
  goal?: Goal;
  onClose: () => void;
  onSaved: (id: string) => void;
  onDeleted?: () => void;
};

const MAX_MEMO_LENGTH = 5000;

const MEASURES = [
  { value: 'TASKS', label: '끝낸 할 일' },
  { value: 'NUMBER', label: '숫자' },
] as const;

const OPTION_CLASS =
  'grid h-12 cursor-pointer place-items-center rounded-md outline-ring hover:bg-accent has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2';

export const GoalDialog = ({ goal, onClose, onSaved, onDeleted }: Props) => {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [memo, setMemo] = useState(goal?.memo ?? '');
  const [status, setStatus] = useState(goal?.status ?? 'ACTIVE');
  const [startOn, setStartOn] = useState(goal?.startOn ?? processToday());
  const [dueOn, setDueOn] = useState(goal?.dueOn ?? processAddMonths(processToday(), 3));
  const [measure, setMeasure] = useState(goal?.measure ?? 'TASKS');
  const [startText, setStartText] = useState(goal?.startValue?.toString() ?? '');
  const [targetText, setTargetText] = useState(goal?.targetValue?.toString() ?? '');
  const [unit, setUnit] = useState(goal?.unit ?? '');
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingDue, setIsTypingDue] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isPeriodWrong = dueOn <= startOn;
  const startValue = processNumber(startText);
  const targetValue = processNumber(targetText);
  const isMeasured = measure === 'TASKS' || (startValue !== null && targetValue !== null && startValue !== targetValue);

  const canSave = !isSending && !isTypingStart && !isTypingDue && !!title.trim() && !isPeriodWrong && isMeasured;

  const processMessage = () => {
    if (isPeriodWrong) return '목표일을 시작일보다 뒤로 골라 주세요.';
    if (measure === 'NUMBER') {
      if ((startText && startValue === null) || (targetText && targetValue === null)) return '값은 77.5처럼 숫자로 써 주세요.';
      if (startValue !== null && startValue === targetValue) return '목표 값을 시작 값과 다르게 써 주세요.';
    }
    return message;
  };

  const processSave = async () => {
    if (!canSave) return;
    if (memo.length > MAX_MEMO_LENGTH) {
      return setMessage(`메모는 ${MAX_MEMO_LENGTH}자까지 쓸 수 있어요. 지금은 ${memo.length}자예요.`);
    }
    setIsSending(true);
    const number = measure === 'NUMBER' && { unit, startValue, targetValue };
    const body = { title, memo, status, startOn, dueOn, measure, ...number };
    const response = await processGoalRequest(goal ? 'PATCH' : 'POST', goal && `/${goal.id}`, body);
    if (response?.ok) return onSaved(goal ? goal.id : (await response.json()).id);
    setMessage(
      response?.status === 404
        ? '이미 삭제한 프로젝트예요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    void processSave();
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processGoalRequest('DELETE', `/${goal!.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onDeleted?.();
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          if (!goal) return;
          // 고칠 때는 이름이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{goal ? '프로젝트 고치기' : '프로젝트 추가'}</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <Input
            aria-label="프로젝트 이름"
            placeholder="프로젝트 이름"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={100}
            autoComplete="off"
            className="text-lg font-semibold"
          />
          {goal && (
            <fieldset className="grid grid-cols-4 gap-1">
              <legend className="sr-only">상태</legend>
              {GOAL_STATUSES.map(({ value, label }) => (
                <label
                  key={value}
                  className={OPTION_CLASS}
                >
                  <input
                    type="radio"
                    name="goal-status"
                    className="sr-only"
                    checked={status === value}
                    onChange={() => setStatus(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <dl className="flex flex-wrap gap-x-2 gap-y-4">
            <div className="grid content-start gap-1">
              <dt className="text-sm text-muted-foreground">시작일</dt>
              <dd>
                <DatePicker
                  name="시작일"
                  date={startOn}
                  text={startOn}
                  onChange={(date) => date && setStartOn(date)}
                  onTyping={setIsTypingStart}
                />
              </dd>
            </div>
            <div className="grid content-start gap-1">
              <dt className="text-sm text-muted-foreground">목표일</dt>
              <dd>
                <DatePicker
                  name="목표일"
                  date={dueOn}
                  text={dueOn}
                  shortcuts={[
                    { label: '1개월 동안', value: processAddMonths(startOn, 1) },
                    { label: '3개월 동안', value: processAddMonths(startOn, 3) },
                    { label: '6개월 동안', value: processAddMonths(startOn, 6) },
                    { label: '1년 동안', value: processAddMonths(startOn, 12) },
                  ]}
                  onChange={(date) => date && setDueOn(date)}
                  onTyping={setIsTypingDue}
                />
              </dd>
            </div>
          </dl>
          <div className="grid gap-3">
            <fieldset className="grid grid-cols-2 gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">진행률을 재는 방법</legend>
              {MEASURES.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="goal-measure"
                    className="sr-only"
                    checked={measure === value}
                    onChange={() => setMeasure(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {measure === 'NUMBER' && (
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: '시작 값', text: startText, placeholder: '80', onChange: setStartText },
                  { label: '목표 값', text: targetText, placeholder: '72', onChange: setTargetText },
                ].map(({ label, text, placeholder, onChange }) => (
                  <label key={label} className="grid gap-1">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <Input
                      placeholder={placeholder}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={15}
                      value={text}
                      onChange={(event) => onChange(event.target.value)}
                      className="tabular-nums"
                    />
                  </label>
                ))}
                <label className="grid gap-1">
                  <span className="text-sm text-muted-foreground">단위</span>
                  <Input
                    placeholder="kg"
                    autoComplete="off"
                    autoCapitalize="none"
                    maxLength={10}
                    value={unit}
                    onChange={(event) => setUnit(event.target.value)}
                  />
                </label>
              </div>
            )}
          </div>
          <div className="rounded-md border border-input bg-card pt-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <LazyDescriptionField name="메모와 링크" description={memo} onChange={setMemo} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {processMessage()}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap">
            <Button type="button" className="sm:flex-1" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
              {goal ? '바꾼 내용 저장' : '프로젝트 추가'}
              <SaveShortcut />
            </Button>
            {goal && (
              <DeleteButton
                question="이 프로젝트를 삭제할까요? 연결한 할 일은 지우지 않고 연결만 풀어요."
                isDisabled={isSending}
                onDelete={handleDelete}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
