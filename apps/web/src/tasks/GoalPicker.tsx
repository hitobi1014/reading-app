import { useState } from 'react';
import { Check, CornerDownRight, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { type Goal, processGoalName, processGoalRequest, processGoalTree, processIsOpen } from '@/goals/goal';
import { GoalName } from '@/goals/GoalName';
import type { Task } from './task';

type Props = {
  goal: Task['goal'];
  /** 빼면 중간 목표는 고르지 않고 프로젝트만 고른다 */
  milestone?: Task['milestone'];
  /** 이 프로젝트의 상위로 고를 수 있는 것만 보여 준다 */
  childId?: string;
  onChange: (goal: Goal | null, milestone: Task['milestone']) => void;
};

export const GoalPicker = ({ goal, milestone, childId, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const shown = (goals ?? []).filter(
    (item) => (processIsOpen(item) || item.id === goal?.id) && !(childId && (item.parent || item.id === childId)),
  );
  // 프로젝트 바로 아래에 그 프로젝트의 중간 목표와 하위 프로젝트를 늘어놓는다
  const options = processGoalTree(shown).flatMap(({ goal: item, children }) =>
    [item, ...children].flatMap((option) => {
      const depth = option === item ? 0 : 1;
      return [
        { goal: option, milestone: null, depth },
        ...(milestone === undefined ? [] : option.milestones).map((child) => ({ goal: option, milestone: child, depth: depth + 1 })),
      ];
    }),
  );
  const label = goal && processGoalName(goal) + (milestone ? ` > ${milestone.title}` : '');

  const handleOpen = async (value: boolean) => {
    setIsOpen(value);
    if (!value) return;
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  const handlePick = (newGoal: Goal | null, newMilestone: Task['milestone']) => {
    setIsOpen(false);
    onChange(newGoal, newMilestone);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="max-w-full px-3"
          aria-label={label ? `프로젝트, ${label}` : '프로젝트'}
        >
          <Target aria-hidden="true" className={goal ? 'text-primary' : ''} />
          {goal && !milestone ? <GoalName goal={goal} /> : <span className="truncate">{label ?? '프로젝트'}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-72 grid-cols-[minmax(0,1fr)]">
        {isFailed && <p className="px-3 py-2 text-muted-foreground">프로젝트를 불러오지 못했어요. 닫고 다시 눌러 주세요.</p>}
        {!isFailed && !goals && <p className="px-3 py-2 text-muted-foreground">불러오는 중이에요</p>}
        {goals && !options.length && (
          <p className="px-3 py-2 text-muted-foreground">진행 중인 프로젝트가 없어요. 목표 화면에서 추가할 수 있어요.</p>
        )}
        {options.map((option) => {
          const isPicked = option.goal.id === goal?.id && option.milestone?.id === milestone?.id;
          return (
            <Button
              key={option.milestone?.id ?? option.goal.id}
              type="button"
              variant="ghost"
              aria-pressed={isPicked}
              className={`justify-start pr-3 has-[>svg]:pr-3 ${['pl-3 has-[>svg]:pl-3', 'pl-8 has-[>svg]:pl-8', 'pl-14 has-[>svg]:pl-14'][option.depth]} ${option.milestone ? 'font-normal' : ''}`}
              onClick={() => handlePick(option.goal, option.milestone)}
            >
              {option.depth === 1 && !option.milestone && <CornerDownRight aria-hidden="true" className="text-muted-foreground" />}
              <span className="truncate">
                {option.milestone?.title ?? (option.depth ? option.goal.title : processGoalName(option.goal))}
              </span>
              {isPicked && <Check aria-hidden="true" className="ml-auto text-primary" />}
            </Button>
          );
        })}
        {goal && (
          <Button type="button" variant="ghost" className="justify-start px-3" onClick={() => handlePick(null, null)}>
            연결 안 함
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
};
