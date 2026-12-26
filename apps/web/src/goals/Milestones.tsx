import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import type { Task } from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';
import { type GoalDetail, type Milestone, processLongDate } from './goal';
import { MilestoneDialog } from './MilestoneDialog';

type Props = {
  goal: GoalDetail;
  onCheck: (task: Task, isDone: boolean) => void;
  onSaved: (text: string) => void;
};

/** 프로젝트를 나눈 중간 목표와, 그 아래에 묶은 할 일 */
export const Milestones = ({ goal, onCheck, onSaved }: Props) => {
  const [editing, setEditing] = useState<Milestone | 'new' | null>(null);
  const items = goal.milestones.map((milestone) => {
    const tasks = goal.tasks.filter((task) => task.milestone?.id === milestone.id);
    // 진행률처럼, 끝이 없는 반복 할 일은 세지 않는다
    const counted = tasks.filter(({ repeatRule }) => !repeatRule);
    return {
      milestone,
      tasks: [...tasks.filter(({ doneAt }) => !doneAt), ...tasks.filter(({ doneAt }) => doneAt)],
      count: counted.length,
      doneCount: counted.filter(({ doneAt }) => doneAt).length,
    };
  });
  const finishedCount = items.filter(({ count, doneCount }) => count > 0 && count === doneCount).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <CardTitle>중간 목표</CardTitle>
          {items.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {items.length}개 중 {finishedCount}개 완료
            </span>
          )}
        </div>
        <Button type="button" variant="outline" onClick={() => setEditing('new')}>
          중간 목표 추가
        </Button>
      </CardHeader>
      <CardContent>
        {!items.length && (
          <p className="text-muted-foreground">큰 프로젝트라면 이력서 완성, 면접처럼 단계를 나누고 할 일을 묶어 보세요.</p>
        )}
        {items.map(({ milestone, tasks, count, doneCount }) => (
          <section key={milestone.id} aria-label={milestone.title} className="grid gap-3 border-t pt-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold wrap-anywhere">{milestone.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {processLongDate(milestone.dueOn)}까지{count > 0 && `, 할 일 ${doneCount}/${count}개`}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-mt-2 -mr-2 size-12"
                aria-label={`${milestone.title} 수정`}
                onClick={() => setEditing(milestone)}
              >
                <Pencil aria-hidden="true" className="text-muted-foreground" />
              </Button>
            </div>
            {count > 0 && (
              <div aria-hidden="true" className="h-2 rounded-sm bg-muted">
                <div className="h-full rounded-sm bg-primary" style={{ width: `${(doneCount / count) * 100}%` }} />
              </div>
            )}
            {tasks.length > 0 && <TaskList tasks={tasks} hasDate isGoalHidden onCheck={onCheck} onSaved={onSaved} />}
            <div className="-mb-2 -ml-4">
              <AddTaskButton
                isSmall
                name={`${milestone.title}에 할 일 추가`}
                defaultDate={null}
                defaultGoal={goal}
                defaultMilestone={milestone}
                onSaved={onSaved}
              />
            </div>
          </section>
        ))}
      </CardContent>
      {editing && (
        <MilestoneDialog
          goal={goal}
          milestone={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            onSaved(text);
          }}
        />
      )}
    </Card>
  );
};
