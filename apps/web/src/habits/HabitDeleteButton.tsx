import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { type Habit, processHabitRequest } from './habit';

type Props = { habit: Habit; onDeleted: () => void };

export const HabitDeleteButton = ({ habit, onDeleted }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handleOpenChange = (value: boolean) => {
    setIsOpen(value);
    setMessage('');
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processHabitRequest('DELETE', `/${habit.id}`);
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
          aria-label="습관 삭제"
          title="습관 삭제"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogTitle>습관을 삭제할까요?</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <p className="font-semibold wrap-anywhere">{habit.title}</p>
          <DialogDescription className="text-base">
            {habit.doneCount > 0 && `지금까지 ${habit.doneCount}일 한 기록도 함께 사라져요. `}
            삭제한 습관은 되돌릴 수 없어요.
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
