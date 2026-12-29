import { type FormEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { processLongDate, processValueText } from '@/goals/goal';
import { type Habit, processLog, processPositive } from './habit';

type Props = {
  habit: Habit;
  date: string;
  onClose: () => void;
  /** 없으면 그날의 기록을 지운다 */
  onSave: (log?: { amount: number | null; note: string }) => void;
};

/** 그날 한 양과 한 줄 메모를 쓰거나 고친다 */
export const LogDialog = ({ habit, date, onClose, onSave }: Props) => {
  const { title, dailyAmount, unit } = habit;
  const saved = processLog(habit, date);
  const hasAmount = dailyAmount !== null;
  const [text, setText] = useState(saved?.amount?.toString() ?? '');
  const [note, setNote] = useState(saved?.note ?? '');
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const amount = processPositive(text);
  const isMissing = hasAmount && !text.trim();
  const isWrong = hasAmount && !isMissing && !amount;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isMissing) {
      setIsTried(true);
      return processFocusMissing();
    }
    if (!isWrong) onSave({ amount: hasAmount ? amount : null, note });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
        <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <p className="text-muted-foreground">{processLongDate(date)}</p>
          {hasAmount && (
            <div className="grid gap-1">
              <label className="grid gap-1">
                <span className="text-sm text-muted-foreground">한 양</span>
                <span className="flex items-center gap-2">
                  <Input
                    autoFocus
                    aria-invalid={(isTried && isMissing) || undefined}
                    aria-describedby="habit-log-error"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={10}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onFocus={(event) => event.currentTarget.select()}
                    className="w-28 text-lg font-semibold tabular-nums"
                  />
                  <span className="wrap-anywhere text-muted-foreground">/ {processValueText(dailyAmount, unit)}</span>
                </span>
              </label>
              <FieldError id="habit-log-error" text={isTried && isMissing && '한 양을 입력해 주세요.'} />
            </div>
          )}
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">한 줄 메모(선택)</span>
            <Input
              autoFocus={!hasAmount}
              placeholder="하체 운동, 새 곡 시작"
              autoComplete="off"
              maxLength={100}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <p role="alert" className="text-destructive empty:hidden">
            {isWrong && '양은 8이나 0.5처럼 0보다 큰 숫자로 써 주세요.'}
          </p>
          <div className="flex flex-col gap-2">
            <Button type="submit" disabled={isWrong}>
              기록 저장
            </Button>
            {saved && (
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => onSave()}>
                이날 기록 지우기
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
