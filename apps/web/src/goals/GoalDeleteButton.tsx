import { useState } from 'react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { type GoalDetail, processGoalRequest } from './goal';

type Props = { goal: GoalDetail; onDeleted: () => void };

export const GoalDeleteButton = ({ goal, onDeleted }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  // 실수로 지우지 않게, 창을 열 때마다 새로 만든 숫자를 그대로 입력해야 삭제할 수 있다
  const [code, setCode] = useState('');
  const [typedCode, setTypedCode] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isWrong = typedCode.length === 6 && typedCode !== code;
  const deletedTogether = [goal.milestones.length > 0 && '중간 목표', goal.measure === 'NUMBER' && '숫자 기록']
    .filter(Boolean)
    .join('와 ');

  const handleOpenChange = (value: boolean) => {
    setIsOpen(value);
    setCode(String(Math.floor(100000 + Math.random() * 900000)));
    setTypedCode('');
    setMessage('');
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processGoalRequest('DELETE', `/${goal.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onDeleted();
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-12 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label="프로젝트 삭제"
          title="프로젝트 삭제"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogTitle>프로젝트를 삭제할까요?</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <p className="font-semibold wrap-anywhere">{goal.title}</p>
          <DialogDescription className="text-base">
            {deletedTogether && `${deletedTogether}도 함께 삭제돼요. `}
            연결한 할 일, 습관, 책은 지우지 않고 남겨요. 삭제한 프로젝트는 되돌릴 수 없어요.
          </DialogDescription>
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
              aria-invalid={isWrong}
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot key={index} index={index} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {isWrong ? '숫자가 달라요. 위에 보이는 숫자를 다시 입력해 주세요.' : message}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              그대로 두기
            </Button>
            <Button type="button" variant="destructive" disabled={isSending || typedCode !== code} onClick={handleDelete}>
              삭제
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
