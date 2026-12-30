import { type Goal, processIsWaiting } from './goal';

type Props = { goal: Goal };

/** 채운 만큼이 진행률, 세로선이 지난 기간이다 */
export const GoalBar = ({ goal }: Props) => (
  <div aria-hidden="true" className="relative h-2 rounded-sm bg-muted">
    <div className="h-full rounded-sm bg-primary" style={{ width: `${goal.percent ?? 0}%` }} />
    {goal.status === 'ACTIVE' && !processIsWaiting(goal) && (
      <div className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${goal.elapsedPercent}%` }} />
    )}
  </div>
);
