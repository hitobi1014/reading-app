import { type Goal, processGoalPercent } from '@/goals/goal';
import { processEndOn, processPosition } from './timeline';

type Props = { goal: Goal; from: string; to: string };

const ARROW = '0.5rem';

/** 시작일부터 목표일까지의 막대. 채운 만큼이 진행률이고, 화면 밖으로 이어지는 끝은 화살표 모양이다 */
export const TimelineBar = ({ goal, from, to }: Props) => {
  const start = processPosition(goal.startOn, from, to);
  const end = processPosition(processEndOn(goal), from, to);
  const left = Math.max(start, 0);
  const width = Math.min(end, 100) - left;
  const isCutLeft = start < 0;
  const isCutRight = end > 100;
  const percent = processGoalPercent(goal);
  const isDone = goal.status === 'DONE';
  const isMeasured = isDone || percent !== null;
  const filled = isDone ? 100 : ((start + ((end - start) * (percent ?? 0)) / 100 - left) / width) * 100;
  const clipPath = `polygon(${[
    ...(isCutLeft ? [`${ARROW} 100%`, '0 50%', `${ARROW} 0`] : ['0 100%', '0 0']),
    ...(isCutRight ? [`calc(100% - ${ARROW}) 0`, '100% 50%', `calc(100% - ${ARROW}) 100%`] : ['100% 0', '100% 100%']),
  ].join(', ')})`;
  const shape = isCutLeft || isCutRight ? { clipPath } : undefined;

  return (
    <span aria-hidden="true" className="relative block h-4">
      {end >= 0 && start < 100 && (
        <span
          className={`absolute inset-y-0 min-w-1 overflow-hidden rounded-[2px] ${isMeasured ? 'bg-[color-mix(in_srgb,var(--primary)_25%,var(--card))]' : 'bg-primary'}`}
          style={{ left: `${left}%`, width: `${width}%`, ...shape }}
        >
          {isMeasured ? (
            <span
              className={`block h-full ${isDone ? 'bg-muted-foreground/60' : 'bg-primary'}`}
              style={{ width: `${Math.min(Math.max(filled, 0), 100)}%` }}
            />
          ) : (
            // 진행률을 잴 수 없으면 테두리만 남긴다
            <span className="absolute inset-px rounded-[1px] bg-card" style={shape} />
          )}
        </span>
      )}
      {goal.milestones
        .map(({ id, dueOn }) => ({ id, position: processPosition(dueOn, from, to) }))
        .filter(({ position }) => position >= 0 && position <= 100)
        .map(({ id, position }) => (
          <span
            key={id}
            className="absolute top-0.5 size-3 -translate-x-1/2 rounded-full border-2 border-foreground bg-card"
            style={{ left: `${position}%` }}
          />
        ))}
    </span>
  );
};
