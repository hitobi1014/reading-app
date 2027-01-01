import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { processNumber, processValueText } from '@/goals/goal';
import { DatePicker } from '@/tasks/DatePicker';
import { processAddDays, processToday } from '@/tasks/task';
import { type BodyLog, processBodyRequest, processFatMass, processFatPercent } from './body';
import type { InbodyResult } from './inbody';

type Props = {
  logs: BodyLog[];
  /** 처음에 고를 날짜 */
  initialDate: string;
  onClose: () => void;
  onSaved: () => void;
  /** 인바디 이미지에서 값을 읽었을 때 */
  onRead: (result: InbodyResult) => void;
};

// 체중계에 %만 나오는 사람이 매번 바꾸지 않게 기기에 저장한다
const FAT_PERCENT_KEY = 'body-fat-percent';

const processReadIsPercent = () => localStorage.getItem(FAT_PERCENT_KEY) === 'true';

const processIsWrong = (text: string, max: number) => {
  if (!text.trim()) return false;
  const value = processNumber(text);
  return value === null || value <= 0 || value > max;
};

// 고른 날에 이미 잰 수치가 있으면 채워서, 다시 저장해도 다른 수치가 지워지지 않게 한다
const processInitial = (logs: BodyLog[], date: string) => {
  const log = logs.find((item) => item.date === date);
  // 체중이 없어 한쪽만 있는 기록은 있는 쪽으로 보여 준다
  const isPercent = !log || (log.fatMass === null) === (log.fatPercent === null) ? processReadIsPercent() : log.fatMass === null;
  return {
    isPercent,
    texts: {
      weight: log?.weight?.toString() ?? '',
      muscle: log?.muscle?.toString() ?? '',
      fat: log?.[isPercent ? 'fatPercent' : 'fatMass']?.toString() ?? '',
      waist: log?.waist?.toString() ?? '',
    },
  };
};

/** 하루의 체성분을 쓰거나 고친다 */
export const BodyDialog = ({ logs, initialDate, onClose, onSaved, onRead }: Props) => {
  const [date, setDate] = useState(initialDate);
  const [{ texts, isPercent }, setInput] = useState(() => processInitial(logs, initialDate));
  const [isTypingDate, setIsTypingDate] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [readMessage, setReadMessage] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const handlePickDate = (picked: string) => {
    setDate(picked);
    setIsTried(false);
    setInput(processInitial(logs, picked));
  };

  const saved = logs.find((log) => log.date === date);
  const isFuture = date > processToday();
  const weight = processNumber(texts.weight);
  const fat = processNumber(texts.fat);
  const fields = [
    { name: 'weight', field: 'weight', label: '체중', unit: 'kg', max: 500 },
    { name: 'muscle', field: 'muscle', label: '골격근량', unit: 'kg', max: 500 },
    isPercent
      ? ({ name: 'fat', field: 'fatPercent', label: '체지방률', unit: '%', max: 100 } as const)
      : ({ name: 'fat', field: 'fatMass', label: '체지방량', unit: 'kg', max: weight ?? 500 } as const),
    { name: 'waist', field: 'waist', label: '허리둘레', unit: 'cm', max: 500 },
  ] as const;
  const isWrong = fields.some(({ name, max }) => processIsWrong(texts[name], max));
  const isEmpty = fields.every(({ name }) => !texts[name].trim());
  const canSave = !isWrong && !isFuture && !isTypingDate && !isSending;
  /** 쓰지 않은 쪽의 체지방 */
  const otherFat = isWrong ? null : isPercent ? processFatMass(weight, fat) : processFatPercent(weight, fat);

  const handleFatUnit = () => {
    localStorage.setItem(FAT_PERCENT_KEY, String(!isPercent));
    // 체중이 없으면 바꿔 계산할 수 없으므로, kg가 %로 잘못 저장되지 않게 비운다
    setInput({ isPercent: !isPercent, texts: { ...texts, fat: otherFat?.toString() ?? '' } });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    if (isEmpty) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    setSaveMessage('');
    const values = Object.fromEntries(fields.map(({ name, field }) => [field, processNumber(texts[name])]));
    const response = await processBodyRequest('PUT', `/${date}`, values);
    if (response?.ok) return onSaved();
    setIsSending(false);
    setSaveMessage('기록하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
  };

  const handleImage = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    // 같은 이미지를 다시 골라도 알 수 있게 비운다
    target.value = '';
    if (!file) return;
    setIsReading(true);
    setReadMessage('');
    // 글자 인식은 용량이 커서 이미지를 골랐을 때만 받는다
    const reader = await import('./inbody').catch(() => null);
    try {
      if (!reader) throw new Error('글자 인식 코드를 받지 못했습니다');
      return onRead(await reader.processReadInbody(file));
    } catch (error) {
      console.error(error);
      setReadMessage(
        reader && error instanceof reader.UnreadableError
          ? '이미지에서 값을 찾지 못했어요. 인바디 앱에서 저장한 요약 카드나 결과지를 자르지 말고 올려 주세요. 아래에 직접 써도 돼요.'
          : '이미지를 읽지 못했어요. 연결을 확인하고 다시 올려 주세요.',
      );
    }
    setIsReading(false);
  };

  const processMessage = () => {
    if (!isPercent && weight !== null && fat !== null && fat > weight) {
      return '체지방량이 체중보다 커요. %로 잰 값이면 ‘체지방률(%)로 쓰기’를 눌러 주세요.';
    }
    if (isWrong) return `77.5처럼 0보다 큰 숫자로 써 주세요.${isPercent ? ' 체지방률은 100까지 쓸 수 있어요.' : ''}`;
    if (isFuture) return '오늘이나 지난 날짜를 골라 주세요.';
    return '';
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{saved ? '체성분 수정' : '체성분 기록'}</DialogTitle>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          aria-label="인바디 이미지"
          className="hidden"
          onChange={handleImage}
        />
        <Button type="button" variant="outline" disabled={isReading} onClick={() => picker.current?.click()}>
          <ImageUp aria-hidden="true" />
          {isReading ? '이미지를 읽고 있어요' : '인바디 이미지로 채우기'}
        </Button>
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {readMessage}
        </p>
        <form onSubmit={handleSubmit} className="grid gap-3">
          <DatePicker
            name="잰 날짜"
            date={date}
            text={date}
            shortcuts={[
              { label: '오늘', value: processToday() },
              { label: '어제', value: processAddDays(processToday(), -1) },
            ]}
            onChange={(picked) => picked && handlePickDate(picked)}
            onTyping={setIsTypingDate}
          />
          <div className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
            {fields.map(({ name, field, label, unit, max }) => {
              const latest = logs.find((log) => log[field] !== null)?.[field] ?? undefined;
              return (
                <label key={name} className="grid gap-1">
                  <span className="text-sm text-muted-foreground">
                    {label} ({unit})
                  </span>
                  <Input
                    aria-invalid={processIsWrong(texts[name], max) || (isTried && isEmpty) || undefined}
                    aria-describedby="body-empty-error"
                    placeholder={latest === undefined ? '' : `전에 ${latest}`}
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={8}
                    value={texts[name]}
                    onChange={(event) => setInput({ isPercent, texts: { ...texts, [name]: event.target.value } })}
                    className="tabular-nums"
                  />
                </label>
              );
            })}
          </div>
          <FieldError id="body-empty-error" text={isTried && isEmpty && '수치를 하나 이상 입력해 주세요.'} />
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              {otherFat === null
                ? `체중과 함께 쓰면 ${isPercent ? '체지방량' : '체지방률'}을 계산해요.`
                : isPercent
                  ? `체지방량은 ${processValueText(otherFat, 'kg')}이에요.`
                  : `체지방률은 ${processValueText(otherFat, '%')}예요.`}
            </p>
            <Button type="button" variant="ghost" className="-mr-4" onClick={handleFatUnit}>
              {isPercent ? '체지방량(kg)으로 쓰기' : '체지방률(%)로 쓰기'}
            </Button>
          </div>
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {processMessage() || saveMessage}
          </p>
          <Button type="submit" disabled={!canSave}>
            {saved ? '바꾼 수치 저장' : '체성분 저장'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
