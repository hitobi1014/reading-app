import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Target } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { BodyLogs } from '@/body/BodyLogs';
import { CountUp } from '@/components/CountUp';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useHeld } from '@/components/useHeld';
import { AddHabitButton } from '@/habits/AddHabitButton';
import { processIsEnded } from '@/habits/habit';
import { HabitList } from '@/habits/HabitList';
import { useHabits } from '@/habits/useHabits';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processPendingTasks, processSendDone, processToday, type Task } from '@/tasks/task';
import { GoalStudies } from '@/studies/GoalStudies';
import { processQuotaText } from '@/studies/study';
import { TaskList } from '@/tasks/TaskList';
import { processVibrate } from '@/vibration';
import {
  type GoalDetail,
  processGoalLabel,
  processGoalRequest,
  processHasTarget,
  processIsOpen,
  processIsWaiting,
  processLongDate,
  processNumberText,
  processSubgoalCount,
} from './goal';
import { GoalBooks } from './GoalBooks';
import { GoalBar } from './GoalBar';
import { GoalDeleteButton } from './GoalDeleteButton';
import { GoalDialog } from './GoalDialog';
import { GoalHelp } from './GoalHelp';
import { GoalLogs } from './GoalLogs';
import { Milestones } from './Milestones';
import { Subgoals } from './Subgoals';

export const GoalPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const back: { to: string; label: string } = useLocation().state?.back ?? { to: '/goals', label: '목표' };
  const [goal, setGoal] = useState<GoalDetail | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  /** 하위 프로젝트 때문에 한 번 더 묻는 창 */
  const [asking, setAsking] = useState<'COMPLETE' | 'MEASURE' | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const { habits, isFailed: isHabitFailed, processLoad: processLoadHabits, handleLog } = useHabits(setNotice);
  const { heldIds, handleHold } = useHeld();
  // 여러 개를 빠르게 체크할 때 마지막 요청의 결과만 반영한다
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processGoalRequest('GET', `/${id}`);
    const loaded: GoalDetail | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsMissing(response?.status === 404 || response?.status === 400);
    setIsFailed(!loaded);
    if (loaded) setGoal({ ...loaded, tasks: processPendingTasks(loaded.tasks, ({ goal }) => goal?.id === id) });
  };

  // 상위와 하위를 오갈 때는 화면이 그대로 남으므로 새로 불러온다
  useEffect(() => {
    setGoal(null);
    setNotice(null);
    void processLoad();
  }, [id]);

  const handleCheck = async (task: Task, isDone: boolean) => {
    if (isDone) {
      handleHold(task.id);
      processVibrate('check');
    }
    const request = ++lastRequest.current;
    const doneAt = isDone ? new Date().toISOString() : null;
    setGoal(
      (current) =>
        current && { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, doneAt } : item)) },
    );
    setNotice(isDone ? { text: `‘${task.title}’ 끝냈어요.`, onUndo: () => handleCheck(task, false) } : null);
    const response = await processSendDone(task, doneAt);
    if (!response?.ok) setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    if (request === lastRequest.current) await processLoad();
  };

  const processPatch = async (body: object, text: string, hasRaccoon = false) => {
    setAsking(null);
    const response = await processGoalRequest('PATCH', `/${id}`, body);
    setNotice(response?.ok ? { text, hasRaccoon } : { text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    if (response?.ok) await processLoad();
  };

  const handleComplete = () => processPatch({ status: 'DONE' }, '프로젝트를 완료했어요.', true);

  const handleSaved = (text: string) => {
    setNotice({ text });
    void processLoad();
  };

  const handleLogChanged = (changed: NoticeContent) => {
    setNotice(changed);
    void processLoad();
  };

  const handleSubgoalSaved = (text: string) => {
    handleSaved(text);
    if (goal?.measure === 'TASKS' && !goal.children?.length) setAsking('MEASURE');
  };

  const goalHabits = habits?.filter((habit) => habit.goal?.id === id && !processIsEnded(habit)) ?? [];
  const label = goal && processGoalLabel(goal);
  const open = goal?.tasks.filter(({ doneAt }) => !doneAt) ?? [];
  // 중간 목표에 묶은 할 일은 그 아래에 보여 주므로 따로 모은 목록에서는 뺀다
  const loose = goal?.tasks.filter(({ milestone }) => !milestone) ?? [];
  // 방금 체크한 것은 표시가 그려지는 동안 남은 일로 둔다
  const looseOpen = loose.filter(({ id, doneAt }) => !doneAt || heldIds.includes(id));
  const looseDone = loose.filter((task) => !looseOpen.includes(task));
  // 날짜가 빠른 중간 목표의 할 일부터 권한다
  const next = goal?.milestones.flatMap(({ id }) => open.filter(({ milestone }) => milestone?.id === id))[0] ?? open[0];
  const isBehind = !!goal?.pace && ['STOPPED', 'LATE', 'VERY_LATE'].includes(goal.pace);

  const leftDays = goal && (Date.parse(goal.dueOn) - Date.parse(processToday())) / 86_400_000;

  const children = goal?.children ?? [];
  const unfinished = children.filter(processIsOpen);
  const subgoalCount = processSubgoalCount(children);
  const isAllDone = goal?.status === 'ACTIVE' && subgoalCount.count > 0 && subgoalCount.count === subgoalCount.doneCount;
  const subgoals = goal && !goal.parent && <Subgoals goal={goal} onSaved={handleSubgoalSaved} />;
  const processEmptyText = () => {
    if (goal?.measure === 'SUBGOALS') return '하위 프로젝트를 추가해 주세요';
    if (goal?.measure === 'STUDIES') return goal.studyCount ? '공부에 전체 분량을 써 주세요' : '공부를 연결해 주세요';
    return goal && processIsOpen(goal) ? '할 일을 추가해 주세요' : '할 일 없음';
  };

  // 나눈 뒤에는 중간 목표가 먼저, 나누기 전에는 바로 할 일이 보이게 한다
  const isDivided = !!goal?.milestones.length;
  const milestones = goal && <Milestones goal={goal} onCheck={handleCheck} onSaved={handleSaved} />;

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <Link to={back.to} className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
            <ChevronLeft aria-hidden="true" />
            {back.label}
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
            {goal.parent && (
              <Link
                to={`/goals/${goal.parent.id}`}
                onClick={() => scrollTo(0, 0)}
                className="flex min-h-12 items-center gap-1.5 justify-self-start font-semibold text-primary"
              >
                <Target aria-hidden="true" className="size-5 shrink-0" />
                <span className="sr-only">상위 프로젝트</span>
                <span className="min-w-0 wrap-anywhere underline underline-offset-4">{goal.parent.title}</span>
              </Link>
            )}
            <h1 className="text-3xl wrap-anywhere">{goal.title}</h1>
            {goal.career && (
              <Link
                to={`/career/${goal.career.id}`}
                state={{ back: { to: `/goals/${goal.id}`, label: '프로젝트' } }}
                onClick={() => scrollTo(0, 0)}
                className="flex min-h-12 max-w-full items-center gap-2 justify-self-start"
              >
                <span className="shrink-0 rounded-sm bg-accent px-2 py-0.5 text-sm font-semibold text-primary">경력</span>
                <span className="min-w-0 underline underline-offset-4 wrap-anywhere">{goal.career.company}</span>
              </Link>
            )}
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
          <Card aria-label="진행률" className="gap-4 px-4">
            <div className="flex items-baseline justify-between gap-3">
              {goal.percent === null ? (
                <strong className="text-lg">{processEmptyText()}</strong>
              ) : (
                <strong className="text-5xl leading-none tabular-nums">
                  <CountUp value={goal.percent} />%
                </strong>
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
              {goal.measure === 'SUBGOALS' &&
                goal.percent !== null &&
                (subgoalCount.count === subgoalCount.doneCount
                  ? `하위 프로젝트 ${subgoalCount.count}개를 모두 끝냈어요.`
                  : `하위 프로젝트는 ${subgoalCount.count}개 중 ${subgoalCount.doneCount}개를 끝냈어요. 진행률은 그 평균이에요.`)}
              {goal.measure === 'STUDIES' &&
                goal.percent !== null &&
                `공부는 ${goal.studyCount}개 중 ${goal.doneStudyCount}개를 끝냈어요. 진행률은 그 평균이에요.`}
              {goal.measure === 'TASKS' &&
                goal.percent !== null &&
                `할 일은 ${goal.taskCount}개 중 ${goal.doneCount}개를 끝냈어요.`}
            </p>
            {goal.quota && (
              <div className="grid gap-1 border-t pt-4">
                <p className="text-lg font-semibold">
                  {processQuotaText(goal.quota, goal.unit)}씩 {goal.targetValue! > goal.startValue! ? '하면' : '줄이면'} 돼요
                </p>
                <p className="text-muted-foreground">
                  {leftDays ? `목표일까지 ${leftDays}일 남았어요.` : '오늘이 목표일이에요.'}
                </p>
              </div>
            )}
            {isBehind && next && <p>다음으로 ‘{next.title}’부터 해 보세요.</p>}
            {isAllDone && (
              <div className="grid gap-3 border-t pt-4">
                <p>하위 프로젝트를 모두 끝냈어요. 이 프로젝트도 완료할까요?</p>
                <Button type="button" onClick={handleComplete}>
                  프로젝트 완료하기
                </Button>
              </div>
            )}
            {goal.pace === 'OVERDUE' && !isAllDone && (
              <div className="grid gap-3 border-t pt-4">
                <p>목표일이 지났어요. 다 했으면 완료하고, 더 필요하면 기간을 늘려 주세요.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
                    기간 늘리기
                  </Button>
                  <Button type="button" onClick={() => (unfinished.length ? setAsking('COMPLETE') : handleComplete())}>
                    완료하기
                  </Button>
                </div>
              </div>
            )}
          </Card>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="grid min-w-0 gap-4">
              {goal.measure === 'NUMBER' && <GoalLogs goal={goal} onChanged={handleLogChanged} />}
              {processHasTarget(goal) && goal.measure !== 'NUMBER' && (
                <Card className="px-4">
                  <BodyLogs goal={goal} onChanged={handleLogChanged} />
                </Card>
              )}
              {children.length > 0 && subgoals}
              {isDivided && milestones}
              <Card>
                <CardHeader>
                  <CardTitle>{isDivided ? '그 밖의 할 일' : '할 일'}</CardTitle>
                  <AddTaskButton defaultDate={null} defaultGoal={goal} onSaved={handleSaved} />
                </CardHeader>
                <CardContent>
                  <TaskList tasks={looseOpen} isDoneDayHidden hasDate isGoalHidden onCheck={handleCheck} onSaved={handleSaved} />
                  {!looseOpen.length && (
                    <p className="text-muted-foreground">
                      {goal.tasks.length ? '남은 할 일이 없어요.' : '이 프로젝트에 필요한 일을 하나씩 추가해 보세요.'}
                    </p>
                  )}
                  {!processHasTarget(goal) && open.some(({ repeatRule }) => repeatRule) && (
                    <p className="text-sm text-muted-foreground">반복 할 일은 진행률에 넣지 않아요.</p>
                  )}
                </CardContent>
              </Card>
              {!isDivided && milestones}
              {!children.length && subgoals}
              {looseDone.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>끝낸 할 일</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <TaskList tasks={looseDone} isGoalHidden onCheck={handleCheck} onSaved={handleSaved} />
                  </CardContent>
                </Card>
              )}
            </div>
            <div className="grid min-w-0 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>꾸준히</CardTitle>
                  {habits && (
                    <AddHabitButton
                      defaultGoal={goal}
                      onSaved={(text) => {
                        setNotice({ text });
                        void processLoadHabits();
                      }}
                    />
                  )}
                </CardHeader>
                <CardContent>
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
                </CardContent>
              </Card>
              <GoalStudies key={`studies-${goal.id}`} goal={goal} />
              <GoalBooks key={goal.id} goalId={goal.id} />
              {goal.memo && (
                <Card>
                  <CardHeader>
                    <CardTitle>메모와 링크</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* 편집기는 처음 받은 내용만 쓰므로, 고치면 새로 만든다 */}
                    <LazyDescriptionField key={goal.memo} name="메모와 링크" description={goal.memo} />
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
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
      {asking === 'MEASURE' && (
        <Dialog open onOpenChange={() => setAsking(null)}>
          <DialogContent>
            <DialogTitle>진행률 재는 방법을 바꿀까요?</DialogTitle>
            <DialogDescription className="text-base">
              지금은 끝낸 할 일로 재고 있어요. 바꾸면 하위 프로젝트 진행률의 평균이 이 프로젝트의 진행률이 돼요. 나중에
              ‘수정’에서 바꿀 수 있어요.
            </DialogDescription>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => setAsking(null)}>
                그대로 두기
              </Button>
              <Button
                type="button"
                onClick={() => processPatch({ measure: 'SUBGOALS' }, '이제 하위 프로젝트의 평균으로 진행률을 재요.')}
              >
                바꾸기
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {asking === 'COMPLETE' && (
        <Dialog open onOpenChange={() => setAsking(null)}>
          <DialogContent>
            <DialogTitle>이 프로젝트를 완료할까요?</DialogTitle>
            <DialogDescription className="text-base">
              아직 끝내지 않은 하위 프로젝트가 {unfinished.length}개 있어요. 완료해도 그대로 남아서 계속할 수 있어요.
            </DialogDescription>
            <ul className="divide-y rounded-md border bg-card">
              {unfinished.map((child) => (
                <li key={child.id} className="flex justify-between gap-3 px-4 py-3">
                  <span className="min-w-0 font-semibold wrap-anywhere">{child.title}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {processIsWaiting(child) ? '시작 전' : `${child.percent ?? 0}%`}
                  </span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => setAsking(null)}>
                그대로 두기
              </Button>
              <Button type="button" onClick={handleComplete}>
                완료하기
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
