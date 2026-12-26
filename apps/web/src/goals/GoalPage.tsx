import { useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { BodyLogs } from '@/body/BodyLogs';
import { Button } from '@/components/ui/button';
import { AddHabitButton } from '@/habits/AddHabitButton';
import { processIsEnded } from '@/habits/habit';
import { HabitList } from '@/habits/HabitList';
import { useHabits } from '@/habits/useHabits';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processTaskRequest, processToday, type Task } from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';
import { type GoalDetail, processGoalLabel, processGoalRequest, processHasTarget, processIsOpen, processLongDate, processNumberText } from './goal';
import { GoalBar } from './GoalBar';
import { GoalDeleteButton } from './GoalDeleteButton';
import { GoalDialog } from './GoalDialog';
import { GoalHelp } from './GoalHelp';
import { GoalLogs } from './GoalLogs';
import { Milestones } from './Milestones';

export const GoalPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [goal, setGoal] = useState<GoalDetail | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const { habits, isFailed: isHabitFailed, processLoad: processLoadHabits, handleLog } = useHabits(setNotice);
  // 여러 개를 빠르게 체크할 때 마지막 요청의 결과만 반영한다
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processGoalRequest('GET', `/${id}`);
    const loaded: GoalDetail | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsMissing(response?.status === 404 || response?.status === 400);
    setIsFailed(!loaded);
    if (loaded) setGoal(loaded);
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleCheck = async (task: Task, isDone: boolean) => {
    const request = ++lastRequest.current;
    const doneAt = isDone ? new Date().toISOString() : null;
    setGoal(
      (current) =>
        current && { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, doneAt } : item)) },
    );
    setNotice(isDone ? { text: `‘${task.title}’ 끝냈어요.`, onUndo: () => handleCheck(task, false) } : null);
    const response = await processTaskRequest(isDone ? 'PUT' : 'DELETE', `/${task.id}/done`);
    if (!response?.ok) setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    if (request === lastRequest.current) await processLoad();
  };

  const handleComplete = async () => {
    const response = await processGoalRequest('PATCH', `/${id}`, { status: 'DONE' });
    setNotice({
      text: response?.ok ? '프로젝트를 완료했어요.' : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    });
    if (response?.ok) await processLoad();
  };

  const handleSaved = (text: string) => {
    setNotice({ text });
    void processLoad();
  };

  const handleLogChanged = (changed: NoticeContent) => {
    setNotice(changed);
    void processLoad();
  };

  const goalHabits = habits?.filter((habit) => habit.goal?.id === id && !processIsEnded(habit)) ?? [];
  const label = goal && processGoalLabel(goal);
  const open = goal?.tasks.filter(({ doneAt }) => !doneAt) ?? [];
  const done = goal?.tasks.filter(({ doneAt }) => doneAt) ?? [];
  // 중간 목표에 묶은 할 일은 그 아래에 보여 주므로 따로 모은 목록에서는 뺀다
  const looseOpen = open.filter(({ milestone }) => !milestone);
  const looseDone = done.filter(({ milestone }) => !milestone);
  // 날짜가 빠른 중간 목표의 할 일부터 권한다
  const next = goal?.milestones.flatMap(({ id }) => open.filter(({ milestone }) => milestone?.id === id))[0] ?? open[0];
  const isBehind = !!goal?.pace && ['STOPPED', 'LATE', 'VERY_LATE'].includes(goal.pace);

  return (
    <div className="mx-auto grid max-w-2xl gap-8 px-5 py-6">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <Link to="/goals" className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
            <ChevronLeft aria-hidden="true" />
            목표
          </Link>
          {goal && !isMissing && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                수정
              </Button>
              <GoalDeleteButton goal={goal} onDeleted={() => navigate('/goals', { replace: true })} />
            </div>
          )}
        </div>
        {goal && !isMissing && (
          <div className="grid gap-1">
            <h1 className="text-3xl wrap-anywhere">{goal.title}</h1>
            <p className="text-muted-foreground">
              {processLongDate(goal.startOn)}부터 {processLongDate(goal.dueOn)}까지
            </p>
          </div>
        )}
      </div>
      {isMissing ? (
        <p>삭제했거나 없는 프로젝트예요. 목표로 돌아가 다른 프로젝트를 골라 주세요.</p>
      ) : (
        <LoadState name="프로젝트를" isLoaded={!!goal} isFailed={isFailed} onRetry={processLoad} />
      )}
      {goal && !isMissing && (
        <>
          <section aria-label="진행률" className="grid gap-4 rounded-md border bg-card p-4">
            <div className="flex items-baseline justify-between gap-3">
              {goal.percent === null ? (
                <strong className="text-lg">{processIsOpen(goal) ? '할 일을 추가해 주세요' : '할 일 없음'}</strong>
              ) : (
                <strong className="text-5xl leading-none tabular-nums">{goal.percent}%</strong>
              )}
              <span className="-mr-3.5 flex shrink-0 items-center">
                {label && <span className={`font-semibold ${label.color}`}>{label.label}</span>}
                <GoalHelp />
              </span>
            </div>
            <GoalBar goal={goal} />
            <p className="text-muted-foreground empty:hidden">
              {processHasTarget(goal) && `${processNumberText(goal)}. `}
              {goal.status === 'ACTIVE' && `기간은 ${goal.elapsedPercent}% 지났`}
              {goal.status === 'ACTIVE' && (processHasTarget(goal) || goal.percent === null ? '어요.' : '고, ')}
              {!processHasTarget(goal) && goal.percent !== null && `할 일은 ${goal.taskCount}개 중 ${goal.doneCount}개를 끝냈어요.`}
            </p>
            {isBehind && next && <p>다음으로 ‘{next.title}’부터 해 보세요.</p>}
            {goal.pace === 'OVERDUE' && (
              <div className="grid gap-3 border-t pt-4">
                <p>목표일이 지났어요. 다 했으면 완료하고, 더 필요하면 기간을 늘려 주세요.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                    기간 늘리기
                  </Button>
                  <Button type="button" onClick={handleComplete}>
                    완료하기
                  </Button>
                </div>
              </div>
            )}
          </section>
          {goal.measure === 'NUMBER' && <GoalLogs goal={goal} onChanged={handleLogChanged} />}
          {processHasTarget(goal) && goal.measure !== 'NUMBER' && (
            <BodyLogs goal={goal} onChanged={handleLogChanged} />
          )}
          {goal.memo && (
            <section className="grid gap-3">
              <h2 className="text-xl">메모와 링크</h2>
              {/* 편집기는 처음 받은 내용만 쓰므로, 고치면 새로 만든다 */}
              <LazyDescriptionField key={goal.memo} name="메모와 링크" description={goal.memo} />
            </section>
          )}
          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">꾸준히</h2>
              {habits && (
                <AddHabitButton
                  defaultGoal={goal}
                  onSaved={(text) => {
                    setNotice({ text });
                    void processLoadHabits();
                  }}
                />
              )}
            </div>
            <LoadState name="습관을" isLoaded={!!habits} isFailed={isHabitFailed} onRetry={processLoadHabits} />
            {goalHabits.length > 0 && (
              <>
                <HabitList
                  habits={goalHabits}
                  back={{ to: `/goals/${id}`, label: '프로젝트' }}
                  date={processToday()}
                  onLog={async (...log) => {
                    await handleLog(...log);
                    await processLoad();
                  }}
                />
                <p className="text-sm text-muted-foreground">습관은 진행률에 넣지 않아요.</p>
              </>
            )}
            {habits && !goalHabits.length && (
              <p className="text-muted-foreground">
                이 프로젝트를 돕는 습관을 추가해 보세요. 이미 있는 습관은 습관 화면의 ‘수정’에서 연결할 수 있어요.
              </p>
            )}
          </section>
          <Milestones goal={goal} onCheck={handleCheck} onSaved={handleSaved} />
          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">{goal.milestones.length ? '그 밖의 할 일' : '할 일'}</h2>
              <AddTaskButton defaultDate={null} defaultGoal={goal} onSaved={handleSaved} />
            </div>
            {looseOpen.length > 0 ? (
              <TaskList tasks={looseOpen} hasDate isGoalHidden onCheck={handleCheck} onSaved={handleSaved} />
            ) : (
              <p className="text-muted-foreground">
                {goal.tasks.length ? '남은 할 일이 없어요.' : '이 프로젝트에 필요한 일을 하나씩 추가해 보세요.'}
              </p>
            )}
            {!processHasTarget(goal) && open.some(({ repeatRule }) => repeatRule) && (
              <p className="text-sm text-muted-foreground">반복 할 일은 진행률에 넣지 않아요.</p>
            )}
          </section>
          {looseDone.length > 0 && (
            <section className="grid gap-3">
              <h2 className="text-xl">끝낸 할 일</h2>
              <TaskList tasks={looseDone} isGoalHidden onCheck={handleCheck} onSaved={handleSaved} />
            </section>
          )}
        </>
      )}
      {isEditing && goal && (
        <GoalDialog
          goal={goal}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            handleSaved('바꾼 내용을 저장했어요.');
          }}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
