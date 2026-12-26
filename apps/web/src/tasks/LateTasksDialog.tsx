import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DatePicker } from './DatePicker';
import { DeleteButton } from './DeleteButton';
import { processAddDays, processDateText, processTaskRequest, processToday, type Task } from './task';

type Props = { tasks: Task[]; onClose: () => void; onSaved: (text: string) => void };

export const LateTasksDialog = ({ tasks, onClose, onSaved }: Props) => {
  const [ids, setIds] = useState(() => tasks.map(({ id }) => id));
  const [date, setDate] = useState(() => processAddDays(processToday(), 1));
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const processAll = async (method: string, body: object | undefined, doneText: string) => {
    setIsSending(true);
    const responses = await Promise.all(ids.map((id) => processTaskRequest(method, `/${id}`, body)));
    const failedCount = responses.filter((response) => !response?.ok).length;
    onSaved(failedCount ? `${failedCount}개는 처리하지 못했어요. 연결을 확인하고 다시 해 주세요.` : doneText);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>지난 할 일 정리</DialogTitle>
        <DialogDescription className="text-base">고른 할 일을 한 번에 옮기거나 삭제해요.</DialogDescription>
        <ul className="divide-y rounded-md border bg-card">
          {tasks.map(({ id, title, date: taskDate }) => (
            <li key={id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2">
                <input
                  type="checkbox"
                  checked={ids.includes(id)}
                  onChange={() => setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])}
                  className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                />
                <span className="min-w-0 wrap-anywhere">
                  {title}
                  <span className="block text-sm text-muted-foreground">{processDateText(taskDate!)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          disabled={isSending || !ids.length}
          onClick={() => processAll('PATCH', { date: processToday() }, `${ids.length}개를 오늘로 옮겼어요.`)}
        >
          {ids.length}개 오늘로 옮기기
        </Button>
        <div className="flex gap-2">
          <DatePicker date={date} onChange={(value) => value && setDate(value)} onTyping={setIsTypingDate} />
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={isSending || isTypingDate || !ids.length}
            onClick={() => processAll('PATCH', { date }, `${ids.length}개를 ${processDateText(date)}로 옮겼어요.`)}
          >
            이 날로 옮기기
          </Button>
        </div>
        <DeleteButton
          question={`고른 할 일 ${ids.length}개를 삭제할까요?`}
          isDisabled={isSending || !ids.length}
          onDelete={() => processAll('DELETE', undefined, `${ids.length}개를 삭제했어요.`)}
        />
      </DialogContent>
    </Dialog>
  );
};
