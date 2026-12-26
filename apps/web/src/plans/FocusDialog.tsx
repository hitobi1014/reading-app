import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FocusPicker } from './FocusPicker';
import { MAX_FOCUS_COUNT, processPlanRequest } from './plan';

type Props = {
  /** 저장할 플랜. week/2026-12-21 */
  path: string;
  title: string;
  focuses: { id: string }[];
  /** 한 줄 다짐. 빼면 쓰는 칸을 보이지 않는다 */
  resolution?: string | null;
  onClose: () => void;
  onSaved: (text: string) => void;
};

export const FocusDialog = ({ path, title, focuses, resolution, onClose, onSaved }: Props) => {
  const [ids, setIds] = useState(() => focuses.map(({ id }) => id));
  const [line, setLine] = useState(resolution ?? '');
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const hasLine = resolution !== undefined;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await processPlanRequest('PUT', path, { focusIds: ids, ...(hasLine && { resolution: line }) });
    if (response?.ok) return onSaved('플랜을 저장했어요.');
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="text-base">먼저 챙길 것을 {MAX_FOCUS_COUNT}개까지 골라 주세요.</DialogDescription>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          {hasLine && (
            <label className="grid gap-1">
              <span className="font-semibold">한 줄 다짐 (선택)</span>
              <Input autoComplete="off" maxLength={200} value={line} onChange={(event) => setLine(event.target.value)} />
            </label>
          )}
          <FocusPicker ids={ids} onChange={setIds} />
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            {hasLine ? '저장' : `${ids.length}개로 정하기`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
