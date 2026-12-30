import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PACES, processLongDate } from '@/goals/goal';
import { processToday } from '@/tasks/task';
import { processDoneText, processQuotaText, type StudyDetail } from './study';
import { StudyBar } from './StudyBar';

type Props = {
  study: StudyDetail;
  onLog: () => void;
  onEdit: () => void;
  onStatus: (status: StudyDetail['status'], notice: string) => void;
};

/** 이보다 많으면 칸이 너무 작아져 막대로 보여 준다 */
const MAX_CELLS = 40;

export const StudyProgress = ({ study, onLog, onEdit, onStatus }: Props) => {
  const { status, percent, total, unit, doneCount, dayCount, lastLogOn, startOn, dueOn, doneOn, logs, quota, pace } = study;
  const processIsDone = (number: number) =>
    logs.some(({ startValue, endValue }) => startValue !== null && endValue !== null && startValue <= number && number <= endValue);
  const isFull = total !== null && doneCount >= total;
  // 다 했으면 목표일이 지났어도 끝내기만 권한다
  const isOverdue = pace === 'OVERDUE' && !isFull;
  const leftDays = dueOn ? (Date.parse(dueOn) - Date.parse(processToday())) / 86_400_000 : 0;
  const dates = [
    startOn && `${processLongDate(startOn)}에 시작`,
    doneOn && `${processLongDate(doneOn)}에 끝냄`,
    !doneOn && dueOn && `${processLongDate(dueOn)}까지`,
  ].filter(Boolean);

  return (
    <Card aria-label="진행률" className="gap-4 px-4">
      <div className="flex items-baseline justify-between gap-3">
        <strong className="text-4xl leading-none tabular-nums">
          {percent !== null ? `${percent}%` : dayCount ? `${dayCount}일 공부했어요` : '이제 시작이에요'}
        </strong>
        {pace && <span className={`shrink-0 font-semibold ${PACES[pace].color}`}>{PACES[pace].label}</span>}
      </div>
      {total !== null && percent !== null && (
        <>
          {total <= MAX_CELLS ? (
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1">
              {Array.from({ length: total }, (_, index) => index + 1).map((number) => (
                <li
                  key={number}
                  className={`grid h-7 place-items-center rounded-sm text-sm font-semibold tabular-nums ${processIsDone(number) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                >
                  {number}
                  {processIsDone(number) && <span className="sr-only"> 끝냄</span>}
                </li>
              ))}
            </ol>
          ) : (
            <StudyBar percent={percent} />
          )}
          <p className="text-muted-foreground">
            {total}
            {unit} 중 {doneCount}
            {unit} 끝냈어요.
          </p>
        </>
      )}
      <div className="grid gap-1 text-muted-foreground empty:hidden">
        {dates.length > 0 && <p>{dates.join(', ')}</p>}
        {status === 'DONE' && processDoneText(study) && <p>{processDoneText(study)}.</p>}
        {percent === null && lastLogOn && <p>마지막은 {processLongDate(lastLogOn)}이에요.</p>}
      </div>
      {quota && (
        <div className="grid gap-1 border-t pt-4">
          <p className="text-lg font-semibold">{processQuotaText(quota, unit)}씩 하면 돼요</p>
          <p className="text-muted-foreground">{leftDays ? `목표일까지 ${leftDays}일 남았어요.` : '오늘이 목표일이에요.'}</p>
        </div>
      )}
      {isOverdue && (
        <div className="grid gap-3 border-t pt-4">
          <p>목표일이 {-leftDays}일 지났어요. 다 했으면 끝내고, 더 필요하면 목표일을 바꿔 주세요.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={onEdit}>
              목표일 바꾸기
            </Button>
            <Button type="button" variant="outline" onClick={() => onStatus('DONE', '공부를 끝냈어요!')}>
              공부 끝내기
            </Button>
          </div>
        </div>
      )}
      {status === 'ACTIVE' && isFull && (
        <Button type="button" onClick={() => onStatus('DONE', '공부를 끝냈어요!')}>
          공부 끝내기
        </Button>
      )}
      {(status === 'ACTIVE' || status === 'PLANNED') && (
        <Button type="button" variant={isFull ? 'outline' : 'default'} onClick={onLog}>
          <Pencil aria-hidden="true" />
          공부 기록
        </Button>
      )}
      {(status === 'PAUSED' || status === 'DROPPED' || status === 'DONE') && (
        <Button
          type="button"
          variant={status === 'DONE' ? 'outline' : 'default'}
          onClick={() => onStatus('ACTIVE', '이어서 공부해요.')}
        >
          이어서 공부하기
        </Button>
      )}
    </Card>
  );
};
