import { type KeyboardEvent, useState } from 'react';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DeleteButton } from '@/tasks/DeleteButton';
import { type Habit, processHabitRequest } from './habit';

type Props = {
  /** 없으면 새 습관을 추가한다 */
  habit?: Habit;
  onClose: () => void;
  onSaved: (text: string) => void;
};

export const HabitDialog = ({ habit, onClose, onSaved }: Props) => {
  const [title, setTitle] = useState(habit?.title ?? '');
  const [weeklyCount, setWeeklyCount] = useState(habit ? habit.weeklyCount : 3);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const canSave = !isSending && !!title.trim();

  const processSave = async () => {
    if (!canSave) return;
    setIsSending(true);
    const response = await processHabitRequest(habit ? 'PATCH' : 'POST', habit && `/${habit.id}`, { title, weeklyCount });
    if (response?.ok) return onSaved(habit ? '바꾼 내용을 저장했어요.' : '습관을 추가했어요.');
    setMessage(
      response?.status === 404
        ? '이미 삭제한 습관이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    void processSave();
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processHabitRequest('DELETE', `/${habit!.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onSaved('습관을 삭제했어요.');
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          if (!habit) return;
          // 고칠 때는 이름이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{habit ? '습관 수정' : '습관 추가'}</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <Input
            aria-label="습관이나 취미 이름"
            placeholder="물 마시기, 기타 연습"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={100}
            autoComplete="off"
            className="text-lg font-semibold"
          />
          <div className="grid gap-2">
            <fieldset className="grid grid-cols-4 gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">일주일에 몇 번 할까요?</legend>
              {[1, 2, 3, 4, 5, 6, 7, null].map((value) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="habit-count"
                    className="sr-only"
                    checked={weeklyCount === value}
                    onChange={() => setWeeklyCount(value)}
                  />
                  {value ? `${value}회` : '안 정함'}
                </label>
              ))}
            </fieldset>
            <p className="text-sm text-muted-foreground">
              하루에 여러 번 해도 1회로 세요.{habit && ' 바꾼 횟수는 이번 주부터 적용돼요.'}
            </p>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap">
            <Button type="button" className="sm:flex-1" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
              {habit ? '바꾼 내용 저장' : '습관 추가'}
              <SaveShortcut />
            </Button>
            {habit && (
              <DeleteButton
                question="이 습관을 삭제할까요? 지금까지 체크한 기록도 화면에서 사라져요."
                isDisabled={isSending}
                onDelete={handleDelete}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
