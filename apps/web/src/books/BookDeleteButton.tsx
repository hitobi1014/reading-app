import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { type BookDetail, processBookRequest } from './book';

type Props = { book: BookDetail; onDeleted: () => void };

export const BookDeleteButton = ({ book, onDeleted }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handleOpenChange = (value: boolean) => {
    setIsOpen(value);
    setMessage('');
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processBookRequest('DELETE', `/${book.id}`);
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
          aria-label="책 삭제"
          title="책 삭제"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogTitle>책을 서재에서 삭제할까요?</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <p className="font-semibold wrap-anywhere">{book.title}</p>
          <DialogDescription className="text-base">
            {(book.logs.length > 0 || book.notes.length > 0) && '독서 기록과 메모도 함께 사라져요. '}삭제한 책은 되돌릴 수 없어요.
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
