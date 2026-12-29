import { type KeyboardEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { processLongDate } from '@/goals/goal';
import { DatePicker } from '@/tasks/DatePicker';
import { GoalPicker } from '@/tasks/GoalPicker';
import { processAddDays, processToday, WEEKDAYS } from '@/tasks/task';
import { DurationPicker } from './DurationPicker';
import { type Habit, processEndOn, processHabitRequest, processInteger, processPositive } from './habit';

type Props = {
  /** 없으면 새 습관을 추가한다 */
  habit?: Habit;
  /** 새 습관에 미리 연결해 둘 프로젝트 */
  defaultGoal?: Habit['goal'];
  onClose: () => void;
  onSaved: (text: string) => void;
};

const FREQUENCIES = [
  { value: 'DAYS', label: '매일' },
  { value: 'WEEKLY', label: '주간' },
  { value: 'INTERVAL', label: '반복' },
] as const;

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

export const HabitDialog = ({ habit, defaultGoal = null, onClose, onSaved }: Props) => {
  const today = processToday();
  const [title, setTitle] = useState(habit?.title ?? '');
  const [frequency, setFrequency] = useState<Habit['frequency']>(habit?.frequency ?? 'DAYS');
  const [weekdays, setWeekdays] = useState(habit?.weekdays.length ? habit.weekdays : ALL_DAYS);
  const [weeklyCount, setWeeklyCount] = useState(habit?.weeklyCount ?? 3);
  const [intervalText, setIntervalText] = useState(habit?.intervalDays?.toString() ?? '2');
  const [hasAmount, setHasAmount] = useState(typeof habit?.dailyAmount === 'number');
  const [amountText, setAmountText] = useState(habit?.dailyAmount?.toString() ?? '');
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [stepText, setStepText] = useState(habit?.step.toString() ?? '1');
  const [startOn, setStartOn] = useState(habit?.startOn ?? today);
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [durationText, setDurationText] = useState(habit?.durationDays?.toString() ?? '');
  const [isCustomDuration, setIsCustomDuration] = useState(!['', '1', '7', '30', '365'].includes(durationText));
  const [goal, setGoal] = useState(habit ? habit.goal : defaultGoal);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const intervalDays = processInteger(intervalText, 2, 365);
  const dailyAmount = processPositive(amountText);
  const step = processPositive(stepText);
  const durationDays = processInteger(durationText, 1, 3650);
  const isForever = !durationText && !isCustomDuration;
  const endOn = processEndOn({ startOn, durationDays });

  const isMissing =
    !title.trim() ||
    (frequency === 'INTERVAL' && !intervalText.trim()) ||
    (hasAmount && (!amountText.trim() || !stepText.trim())) ||
    (isCustomDuration && !durationText.trim());
  const isTitleMissing = isTried && !title.trim();
  const isIntervalMissing = isTried && !intervalText.trim();
  const isDurationMissing = isTried && isCustomDuration && !durationText.trim();

  const processInputMessage = () => {
    if (frequency === 'INTERVAL' && intervalText.trim() && !intervalDays) return '반복 간격은 2부터 365까지의 숫자로 써 주세요.';
    if (hasAmount && ((amountText.trim() && !dailyAmount) || (stepText.trim() && !step)))
      return '양은 8이나 0.5처럼 0보다 큰 숫자로 써 주세요.';
    return durationText.trim() && !durationDays ? '목표 일수는 1부터 3650까지의 숫자로 써 주세요.' : '';
  };
  const inputMessage = processInputMessage();
  const canSave = !isSending && !isTypingStart && !inputMessage;

  const processSave = async () => {
    if (!canSave) return;
    if (isMissing) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await processHabitRequest(habit ? 'PUT' : 'POST', habit && `/${habit.id}`, {
      title,
      frequency,
      weekdays,
      weeklyCount,
      intervalDays,
      startOn,
      durationDays: isForever ? null : durationDays,
      goalId: goal?.id ?? null,
      ...(hasAmount && { dailyAmount, unit, step }),
    });
    if (response?.ok) {
      const added = startOn < today ? '습관을 추가했어요. 누르면 지난 날도 체크할 수 있어요.' : '습관을 추가했어요.';
      return onSaved(habit ? '바꾼 내용을 저장했어요.' : added);
    }
    setMessage(
      response?.status === 404
        ? '이미 삭제한 습관이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    void processSave();
  };

  const handleWeekday = (day: number) => {
    const next = weekdays.includes(day) ? weekdays.filter((item) => item !== day) : [...weekdays, day].sort();
    // 요일은 하나 이상 골라야 한다
    if (next.length) setWeekdays(next);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          if (!habit) return;
          // 고칠 때는 이름이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{habit ? `${habit.isReading ? '독서' : '습관'} 수정` : '습관 추가'}</DialogTitle>
        <div className="grid min-w-0 gap-5">
          {!habit?.isReading && (
            <div className="grid gap-1">
              <Input
                aria-label="습관이나 취미 이름"
                aria-invalid={isTitleMissing || undefined}
                aria-describedby="habit-title-error"
                placeholder="물 마시기, 기타 연습"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                autoComplete="off"
                className="text-lg font-semibold"
              />
              <FieldError id="habit-title-error" text={isTitleMissing && '이름을 입력해 주세요.'} />
            </div>
          )}
          <div className="grid gap-2">
            <fieldset className="grid grid-cols-3 gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">빈도</legend>
              {FREQUENCIES.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="habit-frequency"
                    className="sr-only"
                    checked={frequency === value}
                    onChange={() => setFrequency(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {frequency === 'DAYS' && (
              <>
                <fieldset className="grid grid-cols-7 gap-1">
                  <legend className="sr-only">할 요일</legend>
                  {WEEKDAYS.map((label, index) => (
                    <label key={label} className={OPTION_CLASS}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={weekdays.includes(index + 1)}
                        onChange={() => handleWeekday(index + 1)}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <p className="text-sm text-muted-foreground">쉬는 요일은 눌러서 빼 주세요.</p>
              </>
            )}
            {frequency === 'WEEKLY' && (
              <>
                <fieldset className="grid grid-cols-7 gap-1">
                  <legend className="sr-only">한 주에 할 날의 수</legend>
                  {ALL_DAYS.map((count) => (
                    <label key={count} className={OPTION_CLASS}>
                      <input
                        type="radio"
                        name="habit-count"
                        className="sr-only"
                        checked={weeklyCount === count}
                        onChange={() => setWeeklyCount(count)}
                      />
                      {count}
                    </label>
                  ))}
                </fieldset>
                <p className="text-sm text-muted-foreground">요일과 상관없이 한 주에 {weeklyCount}일 하면 돼요.</p>
              </>
            )}
            {frequency === 'INTERVAL' && (
              <>
                <label className="flex items-center gap-2">
                  <Input
                    aria-label="며칠마다 할지"
                    aria-invalid={isIntervalMissing || undefined}
                    aria-describedby="habit-interval-error"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={3}
                    value={intervalText}
                    onChange={(event) => setIntervalText(event.target.value)}
                    className="w-20 text-center tabular-nums"
                  />
                  일마다
                </label>
                <FieldError id="habit-interval-error" text={isIntervalMissing && '며칠마다 할지 입력해 주세요.'} />
                {intervalDays && (
                  <p className="text-sm text-muted-foreground">
                    시작일에 하고, 다음은 {processLongDate(processAddDays(startOn, intervalDays))}이에요.
                  </p>
                )}
              </>
            )}
          </div>
          {!habit?.isReading && (
            <>
              <div className="grid gap-2">
                <fieldset className="grid grid-cols-2 gap-1">
                  <legend className="mb-1 text-sm text-muted-foreground">하루 목표</legend>
                  {[
                    { value: false, label: '한 번 체크' },
                    { value: true, label: '양 채우기' },
                  ].map(({ value, label }) => (
                    <label key={label} className={OPTION_CLASS}>
                      <input
                        type="radio"
                        name="habit-amount"
                        className="sr-only"
                        checked={hasAmount === value}
                        onChange={() => setHasAmount(value)}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                {hasAmount && (
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'habit-amount-error', label: '채울 양', text: amountText, placeholder: '8', onChange: setAmountText },
                      { id: 'habit-unit-error', label: '단위', text: unit, placeholder: '잔', onChange: setUnit },
                      { id: 'habit-step-error', label: '누를 때마다', text: stepText, placeholder: '1', onChange: setStepText },
                    ].map(({ id, label, text, placeholder, onChange }) => {
                      const isEmpty = isTried && label !== '단위' && !text.trim();
                      return (
                        <div key={label} className="grid content-start gap-1">
                          <label className="grid gap-1">
                            <span className="text-sm text-muted-foreground">{label}</span>
                            <Input
                              aria-invalid={isEmpty || undefined}
                              aria-describedby={id}
                              placeholder={placeholder}
                              inputMode={label === '단위' ? 'text' : 'decimal'}
                              autoComplete="off"
                              autoCapitalize="none"
                              maxLength={10}
                              value={text}
                              onChange={(event) => onChange(event.target.value)}
                              className="tabular-nums"
                            />
                          </label>
                          <FieldError id={id} text={isEmpty && '입력해 주세요.'} />
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="text-sm text-muted-foreground">
                  {hasAmount ? '다 채운 날만 한 날로 세고, 덜 채운 양도 기록에 남아요.' : '홈에서 한 번 누르면 끝나요.'}
                </p>
              </div>
              <div className="grid gap-2">
                <div className="flex flex-wrap gap-x-2 gap-y-4">
                  <div className="grid content-start gap-1">
                    <p className="text-sm text-muted-foreground">시작일</p>
                    <DatePicker
                      name="시작일"
                      date={startOn}
                      text={startOn}
                      shortcuts={[
                        { label: '오늘', value: today },
                        { label: '내일', value: processAddDays(today, 1) },
                      ]}
                      onChange={(date) => date && setStartOn(date)}
                      onTyping={setIsTypingStart}
                    />
                  </div>
                  <div className="grid content-start gap-1">
                    <p className="text-sm text-muted-foreground">목표 일수</p>
                    <DurationPicker
                      text={durationText}
                      isCustom={isCustomDuration}
                      isMissing={isDurationMissing}
                      onChange={(text, isCustom) => {
                        setDurationText(text);
                        setIsCustomDuration(isCustom);
                      }}
                    />
                    <FieldError id="habit-duration-error" text={isDurationMissing && '목표 일수를 입력해 주세요.'} />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  {isForever && '끝나는 날 없이 계속해요.'}
                  {endOn && `쉬는 날도 넣어 세요. ${processLongDate(endOn)}까지예요.`}
                </p>
              </div>
            </>
          )}
          <div className="grid justify-items-start gap-1">
            <p className="text-sm text-muted-foreground">이 습관이 돕는 프로젝트(선택)</p>
            <GoalPicker goal={goal} onChange={(picked) => setGoal(picked)} />
          </div>
          {habit && (
            <p className="text-sm text-muted-foreground">바꾼 빈도{!habit.isReading && '와 하루 목표'}는 이번 주부터 적용돼요.</p>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {inputMessage || message}
          </p>
          <Button type="button" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
            {habit ? '바꾼 내용 저장' : '습관 추가'}
            <SaveShortcut />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
