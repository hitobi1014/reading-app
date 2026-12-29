import { type KeyboardEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { DeleteButton } from '@/tasks/DeleteButton';
import { type Goal, type Milestone, processGoalRequest, processLongDate } from './goal';

type Props = {
  goal: Goal;
  /** 없으면 새 중간 목표를 추가한다 */
  milestone?: Milestone;
  onClose: () => void;
  onSaved: (text: string) => void;
};

export const MilestoneDialog = ({ goal, milestone, onClose, onSaved }: Props) => {
  const [title, setTitle] = useState(milestone?.title ?? '');
  const [dueOn, setDueOn] = useState(milestone?.dueOn ?? goal.dueOn);
  const [isTypingDate, setIsTypingDate] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isOutside = dueOn < goal.startOn || dueOn > goal.dueOn;
  const canSave = !isSending && !isTypingDate && !isOutside;
  const isTitleMissing = isTried && !title.trim();
  const path = `/${goal.id}/milestones`;

  const processSave = async () => {
    if (!canSave) return;
    if (!title.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await processGoalRequest(milestone ? 'PATCH' : 'POST', milestone ? `${path}/${milestone.id}` : path, {
      title,
      dueOn,
    });
    if (response?.ok) return onSaved(milestone ? '바꾼 내용을 저장했어요.' : '중간 목표를 추가했어요.');
    setMessage(
      response?.status === 404
        ? '이미 삭제한 중간 목표예요. 창을 닫고 새로고침해 주세요.'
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
    const response = await processGoalRequest('DELETE', `${path}/${milestone!.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onSaved('중간 목표를 삭제했어요.');
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          if (!milestone) return;
          // 고칠 때는 이름이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{milestone ? '중간 목표 수정' : '중간 목표 추가'}</DialogTitle>
        <div className="grid min-w-0 gap-4">
          <div className="grid gap-1">
            <Input
              aria-label="중간 목표 이름"
              aria-invalid={isTitleMissing || undefined}
              aria-describedby="milestone-title-error"
              placeholder="중간 목표 이름"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              autoComplete="off"
              className="text-lg font-semibold"
            />
            <FieldError id="milestone-title-error" text={isTitleMissing && '이름을 입력해 주세요.'} />
          </div>
          <div className="grid gap-1">
            <p className="text-sm text-muted-foreground">끝낼 날짜</p>
            <DatePicker
              name="끝낼 날짜"
              date={dueOn}
              text={dueOn}
              shortcuts={[{ label: '프로젝트 목표일', value: goal.dueOn }]}
              onChange={(date) => date && setDueOn(date)}
              onTyping={setIsTypingDate}
            />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {isOutside
              ? `프로젝트 기간인 ${processLongDate(goal.startOn)}부터 ${processLongDate(goal.dueOn)} 사이로 골라 주세요.`
              : message}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap">
            <Button type="button" className="sm:flex-1" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
              {milestone ? '바꾼 내용 저장' : '중간 목표 추가'}
              <SaveShortcut />
            </Button>
            {milestone && (
              <DeleteButton
                question="이 중간 목표를 삭제할까요? 할 일은 지우지 않고 프로젝트에 남겨요."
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
