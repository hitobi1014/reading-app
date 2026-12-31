import { useState } from 'react';
import { Button } from '@/components/ui/button';

type Props = { label?: string; question: string; isDisabled: boolean; onDelete: () => void };

export const DeleteButton = ({ label = '삭제', question, isDisabled, onDelete }: Props) => {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <Button type="button" variant="ghost" className="text-destructive" disabled={isDisabled} onClick={() => setIsAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div role="group" aria-label="삭제 확인" className="mt-2 grid w-full gap-2 border-t pt-4">
      <p>{question}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" autoFocus onClick={() => setIsAsking(false)}>
          그대로 두기
        </Button>
        <Button type="button" variant="outline" className="text-destructive" disabled={isDisabled} onClick={onDelete}>
          {label}
        </Button>
      </div>
    </div>
  );
};
