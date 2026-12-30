import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { processStudyRequest, type Study } from './study';

type Props = { study: Study; onDeleted: () => void };

export const StudyDeleteButton = ({ study, onDeleted }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handleOpenChange = (value: boolean) => {
    setIsOpen(value);
    setMessage('');
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processStudyRequest('DELETE', `/${study.id}`);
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
          aria-label="공부 삭제"
          title="공부 삭제"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogTitle>공부를 삭제할까요?</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <p className="font-semibold wrap-anywhere">{study.title}</p>
          <DialogDescription className="text-base">
            {study.dayCount > 0 && `${study.dayCount}일 동안 남긴 기록도 함께 사라져요. `}
            삭제한 공부는 되돌릴 수 없어요.
          </DialogDescription>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" autoFocus onClick={() => handleOpenChange(false)}>
              그대로 두기
            </Button>
            <Button type="button" variant="destructive" disabled={isSending} onClick={handleDelete}>
              삭제
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
