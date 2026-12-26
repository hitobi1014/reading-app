import { type FormEvent, useState } from 'react';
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
  onSave: (log?: { amount: number }) => void;
};

/** 그날 한 양을 직접 쓰거나 고친다 */
export const AmountDialog = ({ habit, date, onClose, onSave }: Props) => {
  const saved = processLog(habit, date)?.amount ?? null;
  const [text, setText] = useState(saved?.toString() ?? '');
  const amount = processPositive(text);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (amount) onSave({ amount });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
        <DialogTitle className="wrap-anywhere">{habit.title}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">{processLongDate(date)}에 한 양</span>
            <span className="flex items-center gap-2">
              <Input
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                maxLength={10}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
                className="w-28 text-lg font-semibold tabular-nums"
              />
              <span className="wrap-anywhere text-muted-foreground">/ {processValueText(habit.dailyAmount!, habit.unit)}</span>
            </span>
          </label>
          <p role="alert" className="text-destructive empty:hidden">
            {text && !amount && '양은 8이나 0.5처럼 0보다 큰 숫자로 써 주세요.'}
          </p>
          <div className="flex flex-col gap-2">
            <Button type="submit" disabled={!amount}>
              한 양 저장
            </Button>
            {saved !== null && (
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
