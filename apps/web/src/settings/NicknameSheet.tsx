import { type FormEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { processRequest } from '@/offline';

/** 서버와 같은 값 */
const MAX_NICKNAME_LENGTH = 20;

type Props = { nickname: string; onClose: () => void; onSaved: (nickname: string) => void };

export const NicknameSheet = ({ nickname, onClose, onSaved }: Props) => {
  const [name, setName] = useState(nickname);
  /** 저장을 눌렀는지. 그 뒤부터 고칠 것을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const trimmed = name.trim();
  // 가입할 때 가져온 구글 이름은 제한보다 길 수 있다
  const error =
    (!trimmed && '닉네임을 입력해 주세요.') ||
    (trimmed.length > MAX_NICKNAME_LENGTH && `닉네임을 ${MAX_NICKNAME_LENGTH}자까지 줄여 주세요.`);
  const isInvalid = isTried && !!error;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (error) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    setMessage('');
    const response = await processRequest('PATCH', '/api/me', { nickname: trimmed });
    if (response?.ok) {
      onSaved(trimmed);
      return onClose();
    }
    setMessage('닉네임을 저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>닉네임 변경</SheetTitle>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-1">
            <Input
              aria-label="닉네임"
              aria-invalid={isInvalid || undefined}
              aria-describedby="nickname-error nickname-hint"
              autoComplete="off"
              maxLength={MAX_NICKNAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <FieldError id="nickname-error" text={isInvalid && error} />
            <p id="nickname-hint" className="text-sm text-muted-foreground">
              {MAX_NICKNAME_LENGTH}자까지 쓸 수 있고, 언제든 다시 바꿀 수 있어요.
            </p>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            닉네임 저장
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
