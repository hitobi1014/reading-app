import { CornerDownRight } from 'lucide-react';
import { Link } from 'react-router';
import { processQuotaText } from '@/studies/study';
import {
  type Goal,
  processGoalLabel,
  processGoalName,
  processGoalPercent,
  processHasTarget,
  processIsOpen,
  processIsWaiting,
  processLongDate,
  processNumberText,
  processSubgoalCount,
} from './goal';
import { GoalBar } from './GoalBar';

type Props = {
  goal: Goal;
  /** 하위 프로젝트. 하위로 진행률을 잴 때 몇 개를 끝냈는지 보여 준다 */
  children?: Goal[];
  /** 상위 프로젝트 아래에 늘어놓을 때. 상위의 이름은 빼고, 들여 쓸지 고른다 */
  under?: 'INDENTED' | 'FLAT';
};

/** 목록에서 프로젝트 하나의 진행 상황 */
export const GoalRow = ({ goal, children = [], under }: Props) => {
  const label = processGoalLabel(goal);
  const percent = processGoalPercent(goal);

  const processText = () => {
    if (processIsWaiting(goal)) return `${processLongDate(goal.startOn)}부터`;
    const { count, doneCount } = processSubgoalCount(children);
    const texts = [`${processLongDate(goal.dueOn)}까지`];
    if (goal.quota) texts.unshift(`${processQuotaText(goal.quota, goal.unit)}씩`);
    if (processHasTarget(goal)) texts.unshift(processNumberText(goal));
    else if (goal.measure === 'SUBGOALS') texts.unshift(count ? `하위 프로젝트 ${doneCount}/${count}개` : '하위 프로젝트를 추가해 주세요');
    else if (goal.measure === 'STUDIES') texts.unshift(goal.studyCount ? `공부 ${goal.doneStudyCount}/${goal.studyCount}개` : '공부를 연결해 주세요');
    else if (goal.taskCount) texts.unshift(`할 일 ${goal.doneCount}/${goal.taskCount}개`);
    else if (goal.status !== 'DONE' || !under) texts.unshift(processIsOpen(goal) ? '할 일을 추가해 주세요' : '할 일 없음');
    return texts.join(', ');
  };

  return (
    <Link
      to={`/goals/${goal.id}`}
      onClick={() => scrollTo(0, 0)}
      className={`flex gap-2.5 p-4 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3 ${under === 'INDENTED' ? 'pl-5' : ''}`}
    >
      {under === 'INDENTED' && <CornerDownRight aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}
      <span className="grid min-w-0 flex-1 gap-3">
        <span className="flex items-baseline justify-between gap-3">
          <strong className={`min-w-0 wrap-anywhere ${under ? 'font-semibold' : 'text-lg'}`}>
            {under ? goal.title : processGoalName(goal)}
            {goal.career && (
              <span className="ml-2 rounded-sm bg-accent px-1.5 py-0.5 align-middle text-xs font-semibold whitespace-nowrap text-primary">
                경력
              </span>
            )}
          </strong>
          {label && <span className={`shrink-0 text-sm font-semibold ${label.color}`}>{label.label}</span>}
        </span>
        <GoalBar goal={{ ...goal, percent }} />
        <span className="flex justify-between gap-3 text-sm text-muted-foreground">
          <span>{processText()}</span>
          {percent !== null && <strong className="text-foreground">{percent}%</strong>}
        </span>
      </span>
    </Link>
  );
};
