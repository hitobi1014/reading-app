import { type ReactNode, useState } from 'react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';

type Props = {
  /** 창을 여는 버튼 */
  trigger: ReactNode;
  title: string;
  /** 무엇을 지우는지 */
  name: string;
  description: ReactNode;
  /** 지우고 나서 할 일까지 한다. 지우지 못했으면 false */
  onDelete: () => Promise<boolean>;
};

/** 실수로 지우지 않게, 창을 열 때마다 새로 만든 숫자를 그대로 입력해야 삭제할 수 있다 */
export const CodeDeleteDialog = ({ trigger, title, name, description, onDelete }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [typedCode, setTypedCode] = useState('');
  /** 필수 칸을 비운 채 삭제를 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isMissing = isTried && typedCode.length < 6;
  const isWrong = typedCode.length === 6 && typedCode !== code;

  const handleOpenChange = (value: boolean) => {
    setIsOpen(value);
    setCode(String(Math.floor(100000 + Math.random() * 900000)));
    setTypedCode('');
    setIsTried(false);
    setMessage('');
  };

  const handleDelete = async () => {
    if (typedCode.length < 6) {
      setIsTried(true);
      return processFocusMissing();
    }
    if (isWrong) return;
    setIsSending(true);
    if (await onDelete()) return;
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogTitle>{title}</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <p className="font-semibold wrap-anywhere">{name}</p>
          <DialogDescription className="text-base">{description}</DialogDescription>
          <div className="grid gap-2">
            <label htmlFor="delete-code">
              삭제하려면 숫자 <strong className="text-lg tracking-widest tabular-nums select-none">{code}</strong> 입력
            </label>
            <InputOTP
              id="delete-code"
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              autoComplete="off"
              autoFocus
              value={typedCode}
              onChange={setTypedCode}
              disabled={isSending}
              aria-invalid={isWrong || isMissing}
              aria-describedby="delete-code-error"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot key={index} index={index} aria-invalid={isMissing && !typedCode[index]} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <FieldError id="delete-code-error" text={isMissing && '숫자 6자리를 모두 입력해 주세요.'} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {isWrong ? '숫자가 달라요. 위에 보이는 숫자를 다시 입력해 주세요.' : message}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              그대로 두기
            </Button>
            <Button type="button" variant="destructive" disabled={isSending || isWrong} onClick={handleDelete}>
              삭제
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
