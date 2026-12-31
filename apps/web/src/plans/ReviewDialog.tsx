import { type FormEvent, useEffect, useState } from 'react';
import { FoldButton } from '@/components/FoldButton';
import { CareerReview } from '@/careers/CareerReview';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { LoadState } from '@/tasks/LoadState';
import { processAddDays, processDateText, processDoneDay } from '@/tasks/task';
import { processFocusText } from './FocusList';
import { FocusPicker } from './FocusPicker';
import { MAX_FOCUS_COUNT, processPlanRequest, processSummary, processThisWeek, type WeekPlan } from './plan';

type Props = { plan: WeekPlan; onClose: () => void; onSaved: (text: string) => void };

export const ReviewDialog = ({ plan, onClose, onSaved }: Props) => {
  const nextWeek = processAddDays(plan.startOn, 7);
  // 오래된 주를 돌아볼 때는 이미 지나간 다음 주의 목표를 바꾸지 않는다
  const canPickNext = nextWeek >= processThisWeek();
  const doneTasks = plan.doneTasks ?? [];
  const [isDoneOpen, setIsDoneOpen] = useState(false);
  const [good, setGood] = useState(plan.good ?? '');
  const [change, setChange] = useState(plan.change ?? '');
  const [nextIds, setNextIds] = useState<string[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  // 다음 주에 이미 고른 목표가 없으면 이 주의 목표를 이어서 고른 채로 보여 준다
  const processLoad = async () => {
    const response = await processPlanRequest('GET', `week/${nextWeek}`);
    setIsFailed(!response?.ok);
    if (!response?.ok) return;
    const next: WeekPlan = await response.json();
    const focuses = next.focuses.length ? next.focuses : plan.focuses.filter(({ isOngoing }) => isOngoing);
    setNextIds(focuses.map(({ id }) => id));
  };

  useEffect(() => {
    if (canPickNext) void processLoad();
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await processPlanRequest('PUT', `week/${plan.startOn}/review`, {
      good,
      change,
      nextFocusIds: nextIds ?? undefined,
    });
    if (response?.ok) return onSaved('돌아보기를 마쳤어요.');
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>돌아보기</DialogTitle>
        <DialogDescription className="text-base text-foreground">{processSummary(plan)}.</DialogDescription>
        {plan.focuses.length > 0 && (
          <ul className="grid gap-2">
            {plan.focuses.map((focus) => (
              <li key={focus.id} className="wrap-anywhere">
                {focus.title}
                <span className="block text-sm text-muted-foreground">{processFocusText(focus)}</span>
              </li>
            ))}
          </ul>
        )}
        {doneTasks.length > 0 && (
          <div className="grid gap-2">
            <FoldButton isOpen={isDoneOpen} onToggle={() => setIsDoneOpen(!isDoneOpen)}>
              끝낸 할 일 {doneTasks.length}개
            </FoldButton>
            {isDoneOpen &&
              [...new Set(doneTasks.map(({ doneAt }) => processDoneDay(doneAt)))].map((day) => (
                <section key={day}>
                  <h3 className="text-sm text-muted-foreground">{processDateText(day)}</h3>
                  <ul className="list-disc pl-5">
                    {doneTasks
                      .filter(({ doneAt }) => processDoneDay(doneAt) === day)
                      .map(({ id, title }) => (
                        <li key={id} className="wrap-anywhere">
                          {title}
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
          </div>
        )}
        <CareerReview startOn={plan.startOn} />
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <label className="grid gap-1">
            <span className="font-semibold">잘된 것 (선택)</span>
            <Input autoComplete="off" maxLength={200} value={good} onChange={(event) => setGood(event.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="font-semibold">바꿀 것 (선택)</span>
            <Input autoComplete="off" maxLength={200} value={change} onChange={(event) => setChange(event.target.value)} />
          </label>
          {canPickNext && (
            <section className="grid gap-3 border-t pt-4">
              <div>
                <h3 className="text-lg font-semibold">다음 주에 집중할 목표</h3>
                <p className="text-sm text-muted-foreground">{MAX_FOCUS_COUNT}개까지 고를 수 있어요.</p>
              </div>
              <LoadState name="다음 주 플랜을" isLoaded={!!nextIds} isFailed={isFailed} onRetry={processLoad} />
              {nextIds && <FocusPicker ids={nextIds} onChange={setNextIds} />}
            </section>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending || (canPickNext && !nextIds)}>
            돌아보기 마치기
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
