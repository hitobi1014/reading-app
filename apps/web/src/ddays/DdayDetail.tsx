import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { processLongDate } from '@/goals/goal';
import { processDayCount } from '@/habits/habit';
import { DatePicker } from '@/tasks/DatePicker';
import { processAddDays, processToday } from '@/tasks/task';
import {
  type Dday,
  KINDS,
  processCount,
  processDdayRequest,
  processDdayText,
  processIsAhead,
  processNextHundred,
} from './dday';
import { DdayDialog } from './DdayDialog';

type Step = 'VIEW' | 'EDIT' | 'RESTART' | 'DELETE';

type Props = {
  dday: Dday;
  /** 이것 말고 홈에 고정한 디데이의 수 */
  pinnedCount: number;
  onClose: () => void;
  /** 고치거나 다시 시작하거나 삭제한 뒤에 부른다 */
  onChanged: (text: string) => void;
};

/** 최고 기록과 견주어 하는 말. 다시 시작한 것을 탓하지 않는다 */
const processBestText = (count: number, bestDays: number) => {
  if (!count) return `다시 시작해도 괜찮아요. 최고 기록은 ${bestDays.toLocaleString()}일이에요.`;
  if (count < bestDays) return `${(bestDays - count).toLocaleString()}일 더 지키면 최고 기록과 같아요.`;
  return '지금이 최고 기록이에요.';
};

/** 디데이를 누르면 여는 창. 여기서 고치고, 다시 시작하고, 삭제한다 */
export const DdayDetail = ({ dday, pinnedCount, onClose, onChanged }: Props) => {
  const { id, kind, title, date, bestDays } = dday;
  const today = processToday();
  const [step, setStep] = useState<Step>('VIEW');
  const [restartOn, setRestartOn] = useState(today);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  if (step === 'EDIT') return <DdayDialog dday={dday} pinnedCount={pinnedCount} onClose={onClose} onSaved={onChanged} />;

  const text = processDdayText(dday);
  const count = processCount(dday);
  const best = Math.max(bestDays, count);
  const hasBest = kind === 'QUIT' && bestDays > 0;
  const next = processIsAhead(dday) ? null : processNextHundred(dday);
  const isRestartWrong = restartOn < date || restartOn > today;
  // 며칠 지나서 누르면 끊은 날부터 다시 시작한 날까지만 지킨 날이다
  const keptDays = Math.max(bestDays, processDayCount(date, restartOn));
  const rows = [
    { name: KINDS.find(({ value }) => value === kind)!.dateName, value: processLongDate(date) },
    ...(kind === 'YEARLY' ? [{ name: '다음 기념일', value: text.dayText }] : []),
    ...(hasBest ? [{ name: '최고 기록', value: `${best.toLocaleString()}일` }] : []),
    ...(next ? [{ name: `${next.count.toLocaleString()}일 되는 날`, value: processLongDate(next.date) }] : []),
  ];

  const handleStep = (value: Step) => {
    setStep(value);
    setMessage('');
  };

  const handleRestart = async () => {
    setIsSending(true);
    const response = await processDdayRequest('PUT', `/${id}/restart`, { date: restartOn });
    if (response?.ok) return onChanged('다시 시작했어요. 최고 기록은 그대로 남아 있어요.');
    setMessage('다시 시작하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processDdayRequest('DELETE', `/${id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onChanged('디데이를 삭제했어요.');
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  const alert = (
    <p role="alert" className="text-destructive empty:hidden">
      {message}
    </p>
  );

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        {step === 'VIEW' && (
          <>
            <DialogTitle className="wrap-anywhere">{text.phrase}</DialogTitle>
            <div className="grid min-w-0 gap-5 tabular-nums">
              <div className="grid gap-2">
                <p className="text-4xl font-bold">{text.value}</p>
                <p className="text-muted-foreground empty:hidden">{hasBest ? processBestText(count, bestDays) : text.small}</p>
              </div>
              {hasBest && (
                <div aria-hidden="true" className="h-2 rounded-sm bg-muted">
                  <div className="h-full rounded-sm bg-primary" style={{ width: `${(count / best) * 100}%` }} />
                </div>
              )}
              <dl className="divide-y border-t">
                {rows.map(({ name, value }) => (
                  <div key={name} className="flex justify-between gap-3 py-3">
                    <dt className="text-muted-foreground">{name}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => handleStep('EDIT')}>
                  수정
                </Button>
                {kind === 'QUIT' && (
                  <Button type="button" variant="outline" className="flex-1" onClick={() => handleStep('RESTART')}>
                    다시 시작
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-12 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label="디데이 삭제"
                  title="디데이 삭제"
                  onClick={() => handleStep('DELETE')}
                >
                  <Trash2 aria-hidden="true" className="size-5" />
                </Button>
              </div>
            </div>
          </>
        )}
        {step === 'RESTART' && (
          <>
            <DialogTitle>다시 시작할까요?</DialogTitle>
            <div className="grid min-w-0 gap-5">
              <p>
                고른 날을 0일로 다시 세요.
                {keptDays > 0 && ` 지금까지의 최고 기록 ${keptDays.toLocaleString()}일은 그대로 남아요.`}
              </p>
              <div className="grid gap-1">
                <p className="text-sm text-muted-foreground">다시 시작한 날</p>
                <DatePicker
                  name="다시 시작한 날"
                  date={restartOn}
                  text={restartOn}
                  shortcuts={[
                    { label: '오늘', value: today },
                    { label: '어제', value: processAddDays(today, -1) },
                  ]}
                  onChange={(value) => value && setRestartOn(value)}
                  onTyping={setIsTypingDate}
                />
                {isRestartWrong && (
                  <p role="alert" className="text-sm text-destructive">
                    끊은 날부터 오늘까지의 날로 골라 주세요.
                  </p>
                )}
              </div>
              {alert}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" onClick={() => handleStep('VIEW')}>
                  취소
                </Button>
                <Button type="button" disabled={isSending || isTypingDate || isRestartWrong} onClick={handleRestart}>
                  다시 시작
                </Button>
              </div>
            </div>
          </>
        )}
        {step === 'DELETE' && (
          <>
            <DialogTitle>디데이를 삭제할까요?</DialogTitle>
            <div className="grid min-w-0 gap-4">
              <p className="font-semibold wrap-anywhere">{title}</p>
              <DialogDescription className="text-base">삭제한 디데이는 되돌릴 수 없어요.</DialogDescription>
              {alert}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" autoFocus onClick={() => handleStep('VIEW')}>
                  그대로 두기
                </Button>
                <Button type="button" variant="destructive" disabled={isSending} onClick={handleDelete}>
                  삭제
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
