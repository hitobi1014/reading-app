import { type FormEvent, useState } from 'react';
import { REGEXP_ONLY_DIGITS_AND_CHARS } from 'input-otp';
import { FieldError, processFocusMissing } from '@/components/FieldError';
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
  /** 필수 칸을 비운 채 확인을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const isMissing = isTried && code.length < CODE_LENGTH;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length < CODE_LENGTH) {
      setIsTried(true);
      return processFocusMissing();
    }
    onVerify(code);
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <label htmlFor="invite-code" className="text-muted-foreground">
        받은 초대 코드 8자리를 입력하세요
      </label>
      <div className="grid gap-2">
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
          aria-invalid={isInvalid || isMissing}
          aria-describedby="invite-code-error"
        >
          <InputOTPGroup>
            {[0, 1, 2, 3].map((index) => (
              <InputOTPSlot key={index} index={index} aria-invalid={isMissing && !code[index]} />
            ))}
          </InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>
            {[4, 5, 6, 7].map((index) => (
              <InputOTPSlot key={index} index={index} aria-invalid={isMissing && !code[index]} />
            ))}
          </InputOTPGroup>
        </InputOTP>
        <FieldError id="invite-code-error" text={isMissing && '초대 코드 8자리를 모두 입력해 주세요.'} />
      </div>
      <Button type="submit" variant="secondary" disabled={isSending}>
        코드 확인
      </Button>
    </form>
  );
};
