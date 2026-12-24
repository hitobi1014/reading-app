import type { FormEvent } from 'react';
import { REGEXP_ONLY_DIGITS_AND_CHARS } from 'input-otp';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp';

const CODE_LENGTH = 8;

// 코드만 붙여 넣어도, 초대 링크를 통째로 붙여 넣어도 코드만 남긴다
const processPastedCode = (text: string) =>
  (text.match(/[?&]invite=([^&\s]+)/)?.[1] ?? text).replace(/[^A-Za-z0-9]/g, '');

type Props = {
  code: string;
  isSending: boolean;
  isInvalid: boolean;
  onChange: (code: string) => void;
  onVerify: (code: string) => void;
};

export const InviteCodeForm = ({ code, isSending, isInvalid, onChange, onVerify }: Props) => {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onVerify(code);
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <label htmlFor="invite-code" className="text-muted-foreground">
        받은 초대 코드 8자리를 입력하세요
      </label>
      <InputOTP
        id="invite-code"
        maxLength={CODE_LENGTH}
        pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
        inputMode="text"
        autoComplete="off"
        autoCapitalize="characters"
        value={code}
        onChange={(value) => onChange(value.toUpperCase())}
        onComplete={(value: string) => onVerify(value.toUpperCase())}
        pasteTransformer={processPastedCode}
        disabled={isSending}
        aria-invalid={isInvalid}
      >
        <InputOTPGroup>
          {[0, 1, 2, 3].map((index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          {[4, 5, 6, 7].map((index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <Button type="submit" variant="secondary" disabled={isSending || code.length < CODE_LENGTH}>
        코드 확인
      </Button>
    </form>
  );
};
