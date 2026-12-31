import { ArrowDown, ArrowUp } from 'lucide-react';
import { processValueText } from '@/goals/goal';
import { BODY_METRICS, type BodyLog, type BodyPurpose, processRound } from './body';

type Props = {
  log: BodyLog;
  /** log보다 먼저 잰 기록. 최근 날짜부터 */
  olderLogs: BodyLog[];
  purpose?: BodyPurpose;
};

/** 바로 전에 잰 값과 견준 변화. 좋은 변화는 파랑, 아쉬운 변화는 빨강 */
export const BodyChanges = ({ log, olderLogs, purpose }: Props) => {
  const changes = BODY_METRICS.flatMap(({ field, label, unit, isMoreBetter, noise }) => {
    const value = log[field];
    // 날마다 재는 수치가 다를 수 있어, 그 수치를 잰 가장 가까운 기록과 견준다
    const before = olderLogs.find((older) => older[field] !== null)?.[field];
    if (value === null || before == null) return [];
    const isUpGood = field === 'weight' ? purpose && purpose.pace.min > 0 : isMoreBetter;
    return [{ label, unit, change: processRound(value - before), isUpGood, noise }];
  });
  if (!changes.length) return null;
  const moved = changes.filter(({ change, noise }) => Math.abs(change) >= noise);
  if (!moved.length) return <span className="text-sm text-muted-foreground">직전 기록과 비슷해요</span>;

  return (
    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm font-medium tabular-nums">
      {moved.map(({ label, unit, change, isUpGood }) => {
        const Arrow = change > 0 ? ArrowUp : ArrowDown;
        const color =
          isUpGood === undefined ? 'text-muted-foreground' : change > 0 === isUpGood ? 'text-p3' : 'text-destructive';
        return (
          <span key={label} className={`flex min-w-29 items-center gap-1 whitespace-nowrap sm:min-w-0 ${color}`}>
            <Arrow aria-hidden="true" className="size-4 shrink-0" />
            {label} {change > 0 ? '+' : '-'}
            {/* 비율끼리의 차이라서 %p */}
            {processValueText(Math.abs(change), unit === '%' ? '%p' : unit)}
          </span>
        );
      })}
    </span>
  );
};
