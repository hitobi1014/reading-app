import { useState } from 'react';
import { Check, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { type Goal, processGoalRequest, processIsOpen } from '@/goals/goal';
import type { Task } from './task';

type Props = { goal: Task['goal']; onChange: (goal: Task['goal']) => void };

export const GoalPicker = ({ goal, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const options = goals?.filter((item) => processIsOpen(item) || item.id === goal?.id) ?? [];

  const handleOpen = async (value: boolean) => {
    setIsOpen(value);
    if (!value) return;
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  const handlePick = (value: Task['goal']) => {
    setIsOpen(false);
    onChange(value);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="max-w-full px-3"
          aria-label={goal ? `프로젝트, ${goal.title}` : '프로젝트'}
        >
          <Target aria-hidden="true" className={goal ? 'text-primary' : ''} />
          <span className="truncate">{goal?.title ?? '프로젝트'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-72 grid-cols-[minmax(0,1fr)]">
        {isFailed && <p className="px-3 py-2 text-muted-foreground">프로젝트를 불러오지 못했어요. 닫고 다시 눌러 주세요.</p>}
        {!isFailed && !goals && <p className="px-3 py-2 text-muted-foreground">불러오는 중이에요</p>}
        {goals && !options.length && (
          <p className="px-3 py-2 text-muted-foreground">진행 중인 프로젝트가 없어요. 목표 화면에서 추가할 수 있어요.</p>
        )}
        {options.map(({ id, title }) => (
          <Button
            key={id}
            type="button"
            variant="ghost"
            aria-pressed={id === goal?.id}
            className="justify-start px-3 has-[>svg]:px-3"
            onClick={() => handlePick({ id, title })}
          >
            <span className="truncate">{title}</span>
            {id === goal?.id && <Check aria-hidden="true" className="ml-auto text-primary" />}
          </Button>
        ))}
        {goal && (
          <Button type="button" variant="ghost" className="justify-start px-3" onClick={() => handlePick(null)}>
            연결 안 함
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
};
