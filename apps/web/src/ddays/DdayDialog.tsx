import { type KeyboardEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { processAddDays, processToday } from '@/tasks/task';
import { type Dday, ENDINGS, KINDS, MAX_PINNED_COUNT, processDdayRequest, processDdayText } from './dday';

type Props = {
  /** 없으면 새 디데이를 추가한다 */
  dday?: Dday;
  /** 이것 말고 홈에 고정한 디데이의 수 */
  pinnedCount: number;
  onClose: () => void;
  onSaved: (text: string) => void;
};

export const DdayDialog = ({ dday, pinnedCount, onClose, onSaved }: Props) => {
  const today = processToday();
  const canPin = pinnedCount < MAX_PINNED_COUNT;
  const [kind, setKind] = useState<Dday['kind']>(dday?.kind ?? 'UPCOMING');
  const [title, setTitle] = useState(dday?.title ?? '');
  const [ending, setEnding] = useState(dday?.ending ?? null);
  const [date, setDate] = useState(dday?.date ?? null);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isFromOne, setIsFromOne] = useState(dday?.isFromOne ?? false);
  const [hasYears, setHasYears] = useState(dday?.kind === 'YEARLY' ? dday.hasYears : true);
  const [isPinned, setIsPinned] = useState(canPin && (dday?.isPinned ?? true));
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const { placeholder, dateName, endings } = KINDS.find(({ value }) => value === kind)!;
  const isDateWrong = kind !== 'UPCOMING' && !!date && date > today;
  const canSave = !isSending && !isTypingDate && !isDateWrong;
  const isTitleMissing = isTried && !title.trim();
  const input = { kind, title: title.trim(), ending, isFromOne: kind === 'SINCE' && isFromOne, hasYears, isPinned };
  const preview =
    date && !isDateWrong
      ? processDdayText({ ...input, title: input.title || placeholder, date, bestDays: kind === 'QUIT' ? (dday?.bestDays ?? 0) : 0 })
      : null;

  const checks = [
    ...(kind === 'SINCE'
      ? [{ label: '첫날을 1일로 세기', text: '연애처럼 만난 날이 1일일 때 켜요.', isChecked: isFromOne, onChange: setIsFromOne }]
      : []),
    ...(kind === 'YEARLY'
      ? [{ label: '몇 주년인지 함께 보기', text: '생일처럼 필요 없으면 꺼요.', isChecked: hasYears, onChange: setHasYears }]
      : []),
    {
      label: '홈에 고정',
      text: canPin
        ? `${MAX_PINNED_COUNT}개까지 고정할 수 있어요.`
        : `이미 ${MAX_PINNED_COUNT}개를 고정했어요. 목표 화면에서 하나를 빼면 고정할 수 있어요.`,
      isChecked: isPinned,
      onChange: setIsPinned,
      isDisabled: !canPin,
    },
  ];

  const handleKind = (value: (typeof KINDS)[number]) => {
    setKind(value.value);
    setEnding(value.endings[0] ?? null);
  };

  const processSave = async () => {
    if (!canSave) return;
    if (!title.trim() || !date) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await processDdayRequest(dday ? 'PUT' : 'POST', dday && `/${dday.id}`, { ...input, date });
    if (response?.ok) return onSaved(dday ? '바꾼 내용을 저장했어요.' : '디데이를 추가했어요.');
    const reasons: Record<number, string> = {
      404: '이미 삭제한 디데이예요. 창을 닫고 새로고침해 주세요.',
      409: `홈에는 ${MAX_PINNED_COUNT}개까지 고정할 수 있어요. ‘홈에 고정’을 끄고 저장해 주세요.`,
    };
    setMessage(reasons[response?.status ?? 0] ?? '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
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
          // 종류부터 고르게, 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{dday ? '디데이 수정' : '디데이 추가'}</DialogTitle>
        <div className="grid min-w-0 gap-5">
          <fieldset className="grid grid-cols-2 gap-1">
            <legend className="sr-only">종류</legend>
            {KINDS.map((item) => (
              <label key={item.value} className={`${OPTION_CLASS} h-auto content-center py-2 text-center`}>
                <input
                  type="radio"
                  name="dday-kind"
                  className="sr-only"
                  checked={kind === item.value}
                  onChange={() => handleKind(item)}
                />
                <span className="font-semibold">{item.label}</span>
                <span className="text-sm font-normal">{item.examples}</span>
              </label>
            ))}
          </fieldset>
          <div className="grid gap-1">
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">이름</span>
              <Input
                aria-invalid={isTitleMissing || undefined}
                aria-describedby="dday-title-error"
                placeholder={placeholder}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={30}
                autoComplete="off"
                className="text-lg font-semibold"
              />
            </label>
            <FieldError id="dday-title-error" text={isTitleMissing && '이름을 입력해 주세요.'} />
          </div>
          {endings.length > 0 && (
            <fieldset className="flex gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">이름 뒤에 붙일 말</legend>
              {endings.map((value) => (
                <label key={value} className={`${OPTION_CLASS} flex-1`}>
                  <input
                    type="radio"
                    name="dday-ending"
                    className="sr-only"
                    checked={ending === value}
                    onChange={() => setEnding(value)}
                  />
                  {value === 'DO' ? `~${ENDINGS.DO}` : ENDINGS[value]}
                </label>
              ))}
            </fieldset>
          )}
          <div className="grid gap-1">
            <p className="text-sm text-muted-foreground">{dateName}</p>
            <DatePicker
              name={dateName}
              date={date}
              text={date ?? undefined}
              shortcuts={
                kind === 'UPCOMING'
                  ? undefined
                  : [
                      { label: '오늘', value: today },
                      { label: '어제', value: processAddDays(today, -1) },
                    ]
              }
              isMissing={isTried && !date}
              onChange={setDate}
              onTyping={setIsTypingDate}
            />
            {isDateWrong && (
              <p role="alert" className="text-sm text-destructive">
                오늘이나 지난 날로 골라 주세요. 오래된 날은 19950301처럼 해를 네 자리로 써 주세요.
              </p>
            )}
          </div>
          {checks.map(({ label, text, isChecked, onChange, isDisabled }) => (
            <label key={label} className={`flex min-h-12 items-center gap-3 ${isDisabled ? 'text-muted-foreground' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                checked={isChecked}
                disabled={isDisabled}
                onChange={(event) => onChange(event.target.checked)}
                className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
              />
              <span>
                <span className="block">{label}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
            </label>
          ))}
          {preview && (
            <div className="grid gap-1">
              <p className="text-sm text-muted-foreground">이렇게 보여요</p>
              <div className="flex items-center justify-between gap-3 rounded-md border bg-card px-4 py-3">
                <span className="min-w-0 font-medium wrap-anywhere">{preview.phrase}</span>
                <span className="shrink-0 text-right tabular-nums">
                  <strong className="block text-xl">{preview.value}</strong>
                  <span className="block text-sm text-muted-foreground">{preview.small}</span>
                </span>
              </div>
            </div>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="button" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
            {dday ? '바꾼 내용 저장' : '디데이 추가'}
            <SaveShortcut />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
