import { type KeyboardEvent, useState } from 'react';
import { BODY_METRICS, BODY_PURPOSES, type BodyLog, processBodyRequest } from '@/body/body';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { GoalPicker } from '@/tasks/GoalPicker';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { processToday } from '@/tasks/task';
import {
  type Goal,
  GOAL_STATUSES,
  type GoalDetail,
  processAddMonths,
  processGoalRequest,
  processIsOpen,
  processLongDate,
  processNumber,
} from './goal';
import { SubgoalConnect } from './SubgoalConnect';

type Props = {
  /** 없으면 새 프로젝트를 추가한다 */
  goal?: GoalDetail;
  /** 새 프로젝트를 이 프로젝트의 하위로 추가한다 */
  parent?: Goal;
  onClose: () => void;
  onSaved: (id: string) => void;
};

const MAX_MEMO_LENGTH = 5000;

const MEASURES = [
  { value: 'TASKS', label: '끝낸 할 일' },
  { value: 'SUBGOALS', label: '하위 프로젝트' },
  { value: 'STUDIES', label: '공부' },
  { value: 'WEIGHT', label: '체성분' },
  { value: 'NUMBER', label: '다른 숫자' },
] as const;

export const GoalDialog = ({ goal, parent: defaultParent, onClose, onSaved }: Props) => {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [memo, setMemo] = useState(goal?.memo ?? '');
  const [status, setStatus] = useState(goal?.status ?? 'ACTIVE');
  const [startOn, setStartOn] = useState(goal?.startOn ?? defaultParent?.startOn ?? processToday());
  const [dueOn, setDueOn] = useState(goal?.dueOn ?? defaultParent?.dueOn ?? processAddMonths(processToday(), 3));
  const [parent, setParent] = useState(goal?.parent ?? defaultParent ?? null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [measure, setMeasure] = useState(goal?.measure ?? 'TASKS');
  const [startText, setStartText] = useState(goal?.startValue?.toString() ?? '');
  const [targetText, setTargetText] = useState(goal?.targetValue?.toString() ?? '');
  const [unit, setUnit] = useState(goal?.unit ?? '');
  const [bodyPurpose, setBodyPurpose] = useState(goal?.bodyPurpose ?? null);
  const [bodyLogs, setBodyLogs] = useState<BodyLog[] | null>(null);
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingDue, setIsTypingDue] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const children = goal?.children ?? [];
  const unfinishedCount = children.filter(processIsOpen).length;
  // 하위나 공부가 있거나 이미 그렇게 재고 있을 때만 그것으로 재는 것을 고를 수 있다
  const canUseSubgoals = !parent && (children.length > 0 || goal?.measure === 'SUBGOALS');
  const canUseStudies = !!goal?.studyCount || goal?.measure === 'STUDIES';
  const measures = MEASURES.filter(
    ({ value }) => (value !== 'SUBGOALS' || canUseSubgoals) && (value !== 'STUDIES' || canUseStudies),
  );
  const hasNumbers = !['TASKS', 'SUBGOALS', 'STUDIES'].includes(measure);
  const isPeriodWrong = dueOn <= startOn;
  const bodyMetric = BODY_METRICS.find((metric) => metric.measure === measure);
  const startValue = processNumber(startText);
  const targetValue = processNumber(targetText);
  const isTitleMissing = isTried && !title.trim();

  const processInputMessage = () => {
    if (isPeriodWrong) return '목표일을 시작일보다 뒤로 골라 주세요.';
    if (!hasNumbers) return '';
    if ((startText.trim() && startValue === null) || (targetText.trim() && targetValue === null))
      return '값은 77.5처럼 숫자로 써 주세요.';
    return startValue !== null && startValue === targetValue ? '목표 값을 시작 값과 다르게 써 주세요.' : '';
  };
  const inputMessage = processInputMessage();

  const processPeriodNote = () => {
    if (!parent || isPeriodWrong) return '';
    if (startOn < parent.startOn) return `‘${parent.title}’의 시작일인 ${processLongDate(parent.startOn)}보다 일러요.`;
    return dueOn > parent.dueOn ? `‘${parent.title}’의 목표일인 ${processLongDate(parent.dueOn)}보다 늦어요.` : '';
  };
  const periodNote = processPeriodNote();
  const name = goal ? '프로젝트 수정' : defaultParent ? '하위 프로젝트 추가' : '프로젝트 추가';
  const canSave = !isSending && !isTypingStart && !isTypingDue && !inputMessage;

  // 체성분을 고르면 마지막으로 잰 값을 시작 값으로 채운다. 불러오지 못하면 직접 쓰면 된다
  const handleMeasure = async (value: Goal['measure']) => {
    setMeasure(value);
    if (value === goal?.measure) {
      setStartText(goal.startValue?.toString() ?? '');
      return setTargetText(goal.targetValue?.toString() ?? '');
    }
    setStartText('');
    setTargetText('');
    const field = BODY_METRICS.find((metric) => metric.measure === value)?.field;
    if (!field) return;
    const response = bodyLogs ? null : await processBodyRequest('GET');
    const logs: BodyLog[] = bodyLogs ?? (response?.ok ? await response.json() : []);
    setBodyLogs(logs);
    const latest = logs.find((log) => log[field] !== null)?.[field];
    if (latest) setStartText(latest.toString());
  };

  const handleParent = (value: Goal | null) => {
    setParent(value);
    if (value && measure === 'SUBGOALS') setMeasure('TASKS');
  };

  const handlePurpose = (value: Goal['bodyPurpose']) => {
    setBodyPurpose(value);
    const purpose = BODY_PURPOSES.find((item) => item.value === value);
    if (purpose && purpose.measure !== measure) void handleMeasure(purpose.measure);
  };

  const processSave = async () => {
    if (!canSave) return;
    if (!title.trim() || (hasNumbers && (!startText.trim() || !targetText.trim()))) {
      setIsTried(true);
      return processFocusMissing();
    }
    if (memo.length > MAX_MEMO_LENGTH) {
      return setMessage(`메모는 ${MAX_MEMO_LENGTH}자까지 쓸 수 있어요. 지금은 ${memo.length}자예요.`);
    }
    setIsSending(true);
    const number = hasNumbers && { unit, startValue, targetValue, bodyPurpose };
    const body = { title, memo, status, startOn, dueOn, measure, parentId: parent?.id ?? null, ...number };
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
        <DialogTitle>{name}</DialogTitle>
        {defaultParent && (
          <fieldset className="grid grid-cols-2 gap-1">
            <legend className="sr-only">추가하는 방법</legend>
            {[
              { value: false, label: '새로 만들기' },
              { value: true, label: '있는 프로젝트 연결' },
            ].map(({ value, label }) => (
              <label key={label} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="goal-connect"
                  className="sr-only"
                  checked={isConnecting === value}
                  onChange={() => setIsConnecting(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {isConnecting && <SubgoalConnect parent={defaultParent!} onSaved={onSaved} />}
        <div className={isConnecting ? 'hidden' : 'grid min-w-0 gap-4'}>
          <div className="grid gap-1">
            <Input
              aria-label="프로젝트 이름"
              aria-invalid={isTitleMissing || undefined}
              aria-describedby="goal-title-error"
              placeholder="프로젝트 이름"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              autoComplete="off"
              className="text-lg font-semibold"
            />
            <FieldError id="goal-title-error" text={isTitleMissing && '이름을 입력해 주세요.'} />
          </div>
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
          {goal && goal.status !== 'DONE' && status === 'DONE' && unfinishedCount > 0 && (
            <p className="text-p2">
              아직 끝내지 않은 하위 프로젝트가 {unfinishedCount}개 있어요. 완료해도 그대로 남아서 계속할 수 있어요.
            </p>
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
          {periodNote && (
            <p className="text-p2">
              {periodNote} 그대로 {goal ? '저장' : '추가'}할 수 있어요.
            </p>
          )}
          <div className="grid gap-3">
            <fieldset className={`grid gap-1 ${measures.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              <legend className="mb-1 text-sm text-muted-foreground">진행률을 재는 방법</legend>
              {measures.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="goal-measure"
                    className="sr-only"
                    checked={measure === value || (value === 'WEIGHT' && !!bodyMetric)}
                    onChange={() => (value === 'WEIGHT' ? handlePurpose('CUT') : handleMeasure(value))}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {measure === 'SUBGOALS' && (
              <p className="text-sm text-muted-foreground">
                하위 프로젝트 진행률의 평균으로 재요. 완료한 것은 100%로 세고, 그만둔 것은 빼요.
              </p>
            )}
            {measure === 'STUDIES' && (
              <p className="text-sm text-muted-foreground">
                연결한 공부 진행률의 평균으로 재요. 끝낸 것은 100%로 세고, 그만둔 것과 전체 분량이 없는 것은 빼요.
              </p>
            )}
            {bodyMetric && (
              <fieldset className="grid grid-cols-4 gap-1">
                <legend className="mb-1 text-sm text-muted-foreground">목적</legend>
                {[...BODY_PURPOSES, { value: null, label: '그 밖에' }].map(({ value, label }) => (
                  <label key={label} className={OPTION_CLASS}>
                    <input
                      type="radio"
                      name="goal-purpose"
                      className="sr-only"
                      checked={bodyPurpose === value}
                      onChange={() => handlePurpose(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            {bodyMetric && (
              <fieldset className="grid grid-cols-3 gap-1 sm:grid-cols-5">
                <legend className="mb-1 text-sm text-muted-foreground">목표로 할 수치</legend>
                {BODY_METRICS.map((metric) => (
                  <label key={metric.measure} className={OPTION_CLASS}>
                    <input
                      type="radio"
                      name="goal-body"
                      className="sr-only"
                      checked={metric === bodyMetric}
                      onChange={() => handleMeasure(metric.measure)}
                    />
                    {metric.label}
                  </label>
                ))}
              </fieldset>
            )}
            {hasNumbers && (
              <div className={`grid gap-2 ${bodyMetric ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {[
                  {
                    id: 'goal-start-error',
                    label: '시작 값',
                    text: startText,
                    placeholder: bodyMetric ? '' : '0',
                    onChange: setStartText,
                  },
                  {
                    id: 'goal-target-error',
                    label: '목표 값',
                    text: targetText,
                    placeholder: bodyMetric ? '' : '100',
                    onChange: setTargetText,
                  },
                ].map(({ id, label, text, placeholder, onChange }) => (
                  <div key={label} className="grid content-start gap-1">
                    <label className="grid gap-1">
                      <span className="text-sm text-muted-foreground">
                        {label}
                        {bodyMetric && ` (${bodyMetric.unit})`}
                      </span>
                      <Input
                        aria-invalid={(isTried && !text.trim()) || undefined}
                        aria-describedby={id}
                        placeholder={placeholder}
                        inputMode="decimal"
                        autoComplete="off"
                        maxLength={15}
                        value={text}
                        onChange={(event) => onChange(event.target.value)}
                        className="tabular-nums"
                      />
                    </label>
                    <FieldError id={id} text={isTried && !text.trim() && `${label}을 입력해 주세요.`} />
                  </div>
                ))}
                {!bodyMetric && (
                  <label className="grid content-start gap-1">
                    <span className="text-sm text-muted-foreground">단위</span>
                    <Input
                      placeholder="만원, 점"
                      autoComplete="off"
                      autoCapitalize="none"
                      maxLength={10}
                      value={unit}
                      onChange={(event) => setUnit(event.target.value)}
                    />
                  </label>
                )}
              </div>
            )}
          </div>
          {goal && (
            <div className="grid justify-items-start gap-1">
              <p className="text-sm text-muted-foreground">상위 프로젝트</p>
              {children.length > 0 ? (
                <p className="text-sm">하위 프로젝트가 있어서 다른 프로젝트의 하위로 넣을 수 없어요.</p>
              ) : (
                <div className="flex max-w-full items-center gap-1">
                  <GoalPicker goal={parent} childId={goal.id} onChange={handleParent} />
                  {parent && (
                    <Button type="button" variant="ghost" className="px-3" onClick={() => setParent(null)}>
                      연결 풀기
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
          <div className="rounded-md border border-input bg-card pt-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <LazyDescriptionField name="메모와 링크" description={memo} onChange={setMemo} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {inputMessage || message}
          </p>
          <Button type="button" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
            {goal ? '바꾼 내용 저장' : name}
            <SaveShortcut />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
