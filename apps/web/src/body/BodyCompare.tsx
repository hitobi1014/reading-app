import { processValueText } from '@/goals/goal';
import { type BodyPoint, processRecentChange, processRound } from './body';

type Props = {
  points: BodyPoint[];
  unit: string;
  /** 맨 처음 기록을 부르는 말 */
  firstName: string;
};

/** 무엇과 견준 변화인지 함께 쓴다. 최근의 변화를 먼저 보여 준다 */
export const BodyCompare = ({ points, unit, firstName }: Props) => {
  const first = points[0];
  const recent = processRecentChange(points);
  const processText = (change: number) =>
    change === 0
      ? '그대로'
      : // 비율끼리의 차이라서 %p
        `${change > 0 ? '+' : '-'}${processValueText(Math.abs(change), unit === '%' ? '%p' : unit)}`;
  const rows = [
    recent && { name: `${recent.weeks}주 전보다`, change: recent.change },
    points.length > 1 &&
      recent?.date !== first.date && { name: `${firstName}보다`, change: processRound(points[points.length - 1].value - first.value) },
  ].filter((row) => !!row);

  return (
    <span className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm tabular-nums empty:hidden">
      {rows.map(({ name, change }) => (
        <span key={name} className="contents">
          <span className="text-muted-foreground">{name}</span>
          <span className="text-right font-semibold">{processText(change)}</span>
        </span>
      ))}
    </span>
  );
};
