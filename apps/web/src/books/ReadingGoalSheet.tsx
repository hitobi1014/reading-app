import { type FormEvent, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { processPlanRequest } from '@/plans/plan';

type Props = {
  year: number;
  /** 지금 목표. 정하지 않았으면 null */
  target: number | null;
  /** 지난해에 읽은 책의 수 */
  lastCount: number;
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onSaved: (text: string) => void;
};

const MAX_TARGET = 1000;

export const ReadingGoalSheet = ({ year, target, lastCount, onClose, onSaved }: Props) => {
  // 처음 정할 때는 한 달에 한 권부터 시작한다
  const [text, setText] = useState(String(target ?? 12));
  /** 쓸 수 없는 수로 저장을 눌렀는지. 그 뒤부터 고칠 곳을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const count = Number(text);
  const isWrong = count < 1 || count > MAX_TARGET;
  const isShownWrong = isWrong && (isTried || count > MAX_TARGET);

  const handleStep = (step: number) => setText(String(Math.min(MAX_TARGET, Math.max(1, count + step))));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isWrong) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await processPlanRequest('PUT', `year/${year}-01-01/book-target`, { bookTarget: count });
    if (response?.ok) return onSaved(`${year}년 목표를 ${count}권으로 정했어요.`);
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // 폰의 키보드가 바로 올라오지 않게 한다. 숫자를 누르면 올라온다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <SheetTitle>{year}년 독서 목표</SheetTitle>
        <form onSubmit={handleSubmit} className="grid gap-4 tabular-nums">
          <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-14 px-0 has-[>svg]:px-0"
              aria-label="한 권 줄이기"
              disabled={count <= 1}
              onClick={() => handleStep(-1)}
            >
              <Minus aria-hidden="true" className="size-6" />
            </Button>
            <label className="flex items-center justify-center gap-2 text-2xl font-bold">
              <Input
                aria-label="올해 읽을 책의 수"
                aria-invalid={isShownWrong || undefined}
                aria-describedby="book-target-error"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={text}
                onChange={(event) => setText(event.target.value.replace(/\D/g, ''))}
                onFocus={(event) => event.target.select()}
                className="h-14 w-28 text-center text-3xl"
              />
              권
            </label>
            <Button
              type="button"
              variant="outline"
              className="h-14 px-0 has-[>svg]:px-0"
              aria-label="한 권 늘리기"
              disabled={count >= MAX_TARGET}
              onClick={() => handleStep(1)}
            >
              <Plus aria-hidden="true" className="size-6" />
            </Button>
          </div>
          <div className="grid gap-1 text-center">
            <FieldError
              id="book-target-error"
              text={isShownWrong && `1권부터 ${MAX_TARGET.toLocaleString()}권까지 숫자로 입력해 주세요.`}
            />
            {!isWrong && (
              <p>
                한 달에 {count % 12 ? '약 ' : ''}
                {Math.round((count / 12) * 10) / 10}권이에요.
              </p>
            )}
            {lastCount > 0 && (
              <p className="text-sm text-muted-foreground">
                {year - 1}년에는 {lastCount}권을 읽었어요.
              </p>
            )}
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            저장
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
