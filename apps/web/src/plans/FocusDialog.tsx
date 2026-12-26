import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { FocusPicker } from './FocusPicker';
import { MAX_FOCUS_COUNT, processPlanRequest, type WeekPlan } from './plan';

type Props = { plan: WeekPlan; onClose: () => void; onSaved: (text: string) => void };

export const FocusDialog = ({ plan, onClose, onSaved }: Props) => {
  const [ids, setIds] = useState(() => plan.focuses.map(({ id }) => id));
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handleSave = async () => {
    setIsSending(true);
    const response = await processPlanRequest('PUT', plan.startOn, { focusIds: ids });
    if (response?.ok) return onSaved(ids.length ? '집중할 목표를 정했어요.' : '집중할 목표를 비웠어요.');
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>집중할 목표 고르기</DialogTitle>
        <DialogDescription className="text-base">이 주에 먼저 챙길 것을 {MAX_FOCUS_COUNT}개까지 골라 주세요.</DialogDescription>
        <FocusPicker ids={ids} onChange={setIds} />
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
        <Button type="button" disabled={isSending} onClick={handleSave}>
          {ids.length}개로 정하기
        </Button>
      </DialogContent>
    </Dialog>
  );
};
