import { lazy, Suspense, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFold } from '@/components/useFold';
import { processAddMonths } from '@/goals/goal';
import { PENDING_TEXT } from '@/offline';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { QuickAddTask } from '@/tasks/QuickAddTask';
import { processDateText, processSavedText, processSendDone, processTaskRequest, processToday, processTypedDate, type Task } from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';
import { processVibrate } from '@/vibration';
import { MonthPicker } from './MonthPicker';
import { processDayDues } from './plan';
import { PlanHeader } from './PlanHeader';
import { usePlan } from './usePlan';
import { useSlide } from './useSlide';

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

const RECORDS = {
  READING: { label: '독서', path: '/library' },
  STUDY: { label: '공부', path: '/studies' },
  HABIT: { label: '습관', path: '/habits' },
  CAREER: { label: '한 일', path: '/career' },
};

export const CalendarPage = () => {
  const [params, setParams] = useSearchParams();
  const today = processToday();
  const thisMonth = `${today.slice(0, 7)}-01`;
  const startOn = processTypedDate(`${params.get('month') ?? ''}-01`) ?? thisMonth;
  const { plan, setPlan, isFailed, lastRequest, processLoad } = usePlan('calendar', startOn);
  const content = useSlide(startOn, !!plan);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const [isTasksShown, setIsTasksShown] = useFold('isCalendarTasksShown', true);
  const [isRecordsShown, setIsRecordsShown] = useFold('isCalendarRecordsShown', true);
  // 긴 막대가 달력을 덮고, 기간은 타임라인에서 볼 수 있어서 처음에는 끈다
  const [isGoalsShown, setIsGoalsShown] = useFold('isCalendarGoalsShown', false);
  const selected = processTypedDate(params.get('date') ?? '') ?? (startOn === thisMonth ? today : startOn);
  const tasks = plan?.tasks.filter(({ date }) => date === selected) ?? [];
  const dues = plan ? processDayDues(plan, selected) : [];
  const records = plan?.records?.filter(({ date }) => date === selected) ?? [];
  const back = { to: `/plan/calendar?month=${startOn.slice(0, 7)}&date=${selected}`, label: '플랜' };

  const handleMonth = (month: string) =>
    setParams(month === thisMonth.slice(0, 7) ? {} : { month }, { replace: true });

  // 고른 날을 주소에 두어, 다른 화면에 다녀와도 그날이 보이게 한다
  const handleSelect = (date: string) => setParams({ month: startOn.slice(0, 7), date }, { replace: true });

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
    if (isDone) processVibrate('check');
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

  const handleAdded = (task: Task, isPending: boolean) => {
    // 바로 아래 목록에 보이므로, 기기에만 저장했거나 반복하는 요일에 맞춰 다른 날로 간 것만 알린다. 알림이 이어서 쓸 칸을 가리지 않게 한다
    if (isPending) handleSaved(`${processSavedText(task)} ${PENDING_TEXT}`);
    else if (task.date === selected) void processLoad();
    else handleSaved(processSavedText(task));
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <PlanHeader
        unit="달"
        text={<MonthPicker month={startOn.slice(0, 7)} onPick={handleMonth} />}
        isCurrent={startOn === thisMonth}
        onMove={(step) => handleMonth((step ? processAddMonths(startOn, step) : thisMonth).slice(0, 7))}
      >
        <div role="group" aria-label="캘린더에 보이기" className="flex gap-1.5">
          {[
            { label: '할 일', isShown: isTasksShown, onChange: setIsTasksShown },
            { label: '기록', isShown: isRecordsShown, onChange: setIsRecordsShown },
            { label: '프로젝트', isShown: isGoalsShown, onChange: setIsGoalsShown },
          ].map(({ label, isShown, onChange }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              aria-pressed={isShown}
              className="gap-1.5 px-3 font-normal has-[>svg]:px-3 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold"
              onClick={() => onChange(!isShown)}
            >
              {isShown && <Check aria-hidden="true" className="text-primary" />}
              {label}
            </Button>
          ))}
        </div>
      </PlanHeader>
      <LoadState name="일정을" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
      {plan && (
        <div ref={content} className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,1fr)_21.25rem]">
          <div className="min-w-0 rounded-lg border bg-card max-lg:-mx-3">
            <Suspense fallback={<p className="p-4 text-muted-foreground">달력을 불러오는 중이에요</p>}>
              <CalendarGrid
                key={startOn}
                plan={{
                  ...plan,
                  tasks: isTasksShown ? plan.tasks : [],
                  records: isRecordsShown ? plan.records : [],
                  goals: isGoalsShown ? plan.goals : [],
                }}
                selected={selected}
                onSelect={handleSelect}
                onMove={(id, date) => handleMoveTask(plan.tasks.find((task) => task.id === id)!, date)}
              />
            </Suspense>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{processDateText(selected)}</CardTitle>
            </CardHeader>
            <CardContent>
              <QuickAddTask date={selected} onSaved={handleAdded} />
              {dues.length > 0 && (
                <ul className={LIST_CLASS}>
                  {dues.map(({ key, id, title, text }) => (
                    <li key={key}>
                      <PageLink
                        to={`/goals/${id}`}
                        state={{ back }}
                        className="grid min-h-14 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                      >
                        <span className="wrap-anywhere">{title}</span>
                        <span className="text-sm wrap-anywhere text-muted-foreground">{text}</span>
                      </PageLink>
                    </li>
                  ))}
                </ul>
              )}
              {tasks.length > 0 && <TaskList key={selected} tasks={tasks} onCheck={handleCheck} onSaved={handleSaved} />}
              {records.length > 0 && (
                <div className="-mb-4 grid gap-2">
                  <h3 className="text-base font-bold">이날의 기록</h3>
                  <ul className={LIST_CLASS}>
                    {records.map(({ id, type, targetId, title, detail }) => (
                      <li key={id}>
                        <PageLink
                          to={`${RECORDS[type].path}/${targetId}`}
                          state={{ back }}
                          className="flex min-h-13 items-center gap-2 px-4 py-2 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                        >
                          <span className="w-11 shrink-0 text-sm font-semibold text-p2">{RECORDS[type].label}</span>
                          <span className="min-w-0">
                            <span className="block wrap-anywhere">{title}</span>
                            <span className="block text-sm wrap-anywhere text-muted-foreground empty:hidden">{detail}</span>
                          </span>
                          <ChevronRight aria-hidden="true" className="ml-auto size-5 shrink-0 text-muted-foreground" />
                        </PageLink>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!dues.length && !tasks.length && !records.length && (
                <p className="text-muted-foreground">이 날에 정해 둔 일이나 남긴 기록이 없어요.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
