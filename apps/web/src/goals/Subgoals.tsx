import { useState } from 'react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { type GoalDetail, processIsOpen, processIsWaiting, processSubgoalCount } from './goal';
import { GoalDialog } from './GoalDialog';
import { GoalRow } from './GoalRow';

type Props = { goal: GoalDetail; onSaved: (text: string) => void };

/** 긴 프로젝트를 나눈 하위 프로젝트 */
export const Subgoals = ({ goal, onSaved }: Props) => {
  const [isAdding, setIsAdding] = useState(false);
  const children = goal.children ?? [];
  const { count, doneCount } = processSubgoalCount(children);
  // 하고 있는 것, 시작 전, 끝낸 것 순서로 보여 준다
  const sorted = [
    ...children.filter((child) => processIsOpen(child) && !processIsWaiting(child)),
    ...children.filter(processIsWaiting),
    ...children.filter((child) => !processIsOpen(child)),
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <CardTitle>하위 프로젝트</CardTitle>
          {count > 0 && (
            <span className="text-sm text-muted-foreground">
              {count}개 중 {doneCount}개 완료
            </span>
          )}
        </div>
        <Button type="button" variant="outline" onClick={() => setIsAdding(true)}>
          하위 프로젝트 추가
        </Button>
      </CardHeader>
      <CardContent>
        {sorted.length > 0 ? (
          <ul className={`${LIST_CLASS} -mb-4`}>
            {sorted.map((child) => (
              <li key={child.id}>
                <GoalRow goal={child} under="FLAT" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">학기나 포트폴리오처럼 기간이 따로 있는 일은 작은 프로젝트로 나눠 보세요.</p>
        )}
      </CardContent>
      {isAdding && (
        <GoalDialog
          parent={goal}
          onClose={() => setIsAdding(false)}
          onSaved={() => {
            setIsAdding(false);
            onSaved('하위 프로젝트를 추가했어요.');
          }}
        />
      )}
    </Card>
  );
};
