import type { GoalRef } from './goal';

/** 한 줄에 쓰는 프로젝트 이름. 좁으면 상위의 이름부터 줄여서 어느 하위인지는 보이게 한다 */
export const GoalName = ({ goal: { title, parent } }: { goal: GoalRef }) =>
  parent ? (
    <span className="flex min-w-0">
      <span className="line-clamp-1 min-w-0 break-all">{parent.title}</span>
      <span className="shrink-0 whitespace-pre"> › </span>
      <span className="line-clamp-1 max-w-[70%] shrink-0 break-all">{title}</span>
    </span>
  ) : (
    <span className="line-clamp-1 break-all">{title}</span>
  );
