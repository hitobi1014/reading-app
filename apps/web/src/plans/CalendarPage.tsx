import { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processAddMonths, processGoalName } from '@/goals/goal';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processDateText, processSendDone, processTaskRequest, processToday, processTypedDate, type Task } from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';
import { PlanHeader } from './PlanHeader';
import { usePlan } from './usePlan';

// 달력 라이브러리가 커서 이 화면을 열 때만 불러온다
const CalendarGrid = lazy(() =>
  import('./CalendarGrid').then(
    (module) => ({ default: module.CalendarGrid }),
    () => ({
      default: () => (
        <p role="alert" className="p-4 text-destructive">
          달력을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.
        </p>
      ),
    }),
  ),
);

export const CalendarPage = () => {
  const [params, setParams] = useSearchParams();
  const today = processToday();
  const thisMonth = `${today.slice(0, 7)}-01`;
  const startOn = processTypedDate(`${params.get('month') ?? ''}-01`) ?? thisMonth;
  const { plan, setPlan, isFailed, lastRequest, processLoad } = usePlan('calendar', startOn);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? (startOn === thisMonth ? today : startOn);
  const tasks = plan?.tasks.filter(({ date }) => date === selected) ?? [];
  const dues = (plan?.goals ?? []).flatMap(({ id, title, parent, dueOn, milestones }) => [
    ...(dueOn === selected
      ? [{ key: id, id, title: processGoalName({ id, title, parent }), text: '프로젝트 목표일' }]
      : []),
    ...milestones
      .filter((item) => item.dueOn === selected)
      .map((item) => ({ key: item.id, id, title: item.title, text: `${processGoalName({ id, title, parent })}의 중간 목표` })),
  ]);

  const handleMoveMonth = (step: number) => {
    const month = step ? processAddMonths(startOn, step) : thisMonth;
    setPicked(null);
    setParams(month === thisMonth ? {} : { month: month.slice(0, 7) }, { replace: true });
  };

  // 화면을 먼저 바꾸고, 저장하지 못하면 되돌린다
  const processSaveTask = async (task: Task, change: Partial<Task>, processSend: () => Promise<Response | null>) => {
    const request = ++lastRequest.current;
    const processChange = (value: Partial<Task>) =>
      setPlan(
        (current) =>
          current && { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, ...value } : item)) },
      );
    processChange(change);
    const response = await processSend();
    if (!response?.ok) {
      processChange({ date: task.date, doneAt: task.doneAt });
      setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 해 주세요.' });
    }
    if (request === lastRequest.current) await processLoad();
  };

  const handleCheck = async (task: Task, isDone: boolean) => {
    setNotice(isDone ? { text: `‘${task.title}’ 끝냈어요.`, onUndo: () => handleCheck(task, false) } : null);
    const doneAt = isDone ? new Date().toISOString() : null;
    await processSaveTask(task, { doneAt }, () => processSendDone(task, doneAt));
  };

  const handleMoveTask = async (task: Task, date: string) => {
    setNotice({
      text: `‘${task.title}’ ${processDateText(date)}로 옮겼어요.`,
      onUndo: () => handleMoveTask({ ...task, date }, task.date!),
    });
    await processSaveTask(task, { date }, () => processTaskRequest('PATCH', `/${task.id}`, { date }));
  };

  const handleSaved = (text: string) => {
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <PlanHeader
        unit="달"
        text={`${startOn.slice(0, 4)}년 ${Number(startOn.slice(5, 7))}월`}
        isCurrent={startOn === thisMonth}
        onMove={handleMoveMonth}
      />
      <LoadState name="일정을" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
      {plan && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
          <div className="min-w-0 rounded-lg border bg-card max-lg:-mx-3">
            <Suspense fallback={<p className="p-4 text-muted-foreground">달력을 불러오는 중이에요</p>}>
              <CalendarGrid
                key={startOn}
                plan={plan}
                selected={selected}
                onSelect={setPicked}
                onMove={(id, date) => handleMoveTask(plan.tasks.find((task) => task.id === id)!, date)}
              />
            </Suspense>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{processDateText(selected)}</CardTitle>
              <div className="-mr-4">
                <AddTaskButton isSmall defaultDate={selected} onSaved={handleSaved} />
              </div>
            </CardHeader>
            <CardContent>
              {dues.length > 0 && (
                <ul className={LIST_CLASS}>
                  {dues.map(({ key, id, title, text }) => (
                    <li key={key}>
                      <Link
                        to={`/goals/${id}`}
                        state={{ back: { to: `/plan/calendar?month=${startOn.slice(0, 7)}`, label: '플랜' } }}
                        onClick={() => scrollTo(0, 0)}
                        className="grid min-h-14 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                      >
                        <span className="wrap-anywhere">{title}</span>
                        <span className="text-sm wrap-anywhere text-muted-foreground">{text}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {tasks.length > 0 && <TaskList tasks={tasks} onCheck={handleCheck} onSaved={handleSaved} />}
              {!dues.length && !tasks.length && <p className="text-muted-foreground">이 날에 정해 둔 일이 없어요.</p>}
            </CardContent>
          </Card>
        </div>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
