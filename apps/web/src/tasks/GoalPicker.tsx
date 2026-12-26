import { useState } from 'react';
import { Check, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { type Goal, processGoalRequest, processIsOpen } from '@/goals/goal';
import type { Task } from './task';

type Props = {
  goal: Task['goal'];
  /** 빼면 중간 목표는 고르지 않고 프로젝트만 고른다 */
  milestone?: Task['milestone'];
  onChange: (goal: Task['goal'], milestone: Task['milestone']) => void;
};

export const GoalPicker = ({ goal, milestone, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  // 프로젝트 바로 아래에 그 프로젝트의 중간 목표를 늘어놓는다
  const options = (goals ?? [])
    .filter((item) => processIsOpen(item) || item.id === goal?.id)
    .flatMap((item) => [{ goal: item, milestone: null }, ...(milestone === undefined ? [] : item.milestones).map((child) => ({ goal: item, milestone: child }))]);
  const label = goal && (milestone ? `${goal.title} > ${milestone.title}` : goal.title);

  const handleOpen = async (value: boolean) => {
    setIsOpen(value);
    if (!value) return;
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  const handlePick = (newGoal: Task['goal'], newMilestone: Task['milestone']) => {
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
          <span className="truncate">{label ?? '프로젝트'}</span>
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
              className={`justify-start pr-3 has-[>svg]:pr-3 ${option.milestone ? 'pl-8 font-normal has-[>svg]:pl-8' : 'pl-3 has-[>svg]:pl-3'}`}
              onClick={() => handlePick(option.goal, option.milestone)}
            >
              <span className="truncate">{option.milestone?.title ?? option.goal.title}</span>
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
