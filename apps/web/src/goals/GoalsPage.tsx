import { Fragment, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { PageGuide } from '@/guide/PageGuide';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DdayCard } from '@/ddays/DdayCard';
import { AddHabitButton } from '@/habits/AddHabitButton';
import { processIsEnded } from '@/habits/habit';
import { HabitList } from '@/habits/HabitList';
import { useHabits } from '@/habits/useHabits';
import { StudyCard } from '@/studies/StudyCard';
import { AddTaskButton } from '@/tasks/AddTaskButton';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import {
  type Goal,
  processGoalLabel,
  processGoalRequest,
  processHasTarget,
  processIsOpen,
  processLongDate,
  processNumberText,
} from './goal';
import { GoalBar } from './GoalBar';
import { GoalDialog } from './GoalDialog';
import { GoalHelp } from './GoalHelp';

export const GoalsPage = () => {
  const navigate = useNavigate();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const { habits, isFailed: isHabitFailed, processLoad: processLoadHabits } = useHabits(setNotice);

  const processLoad = async () => {
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleHabitSaved = (text: string) => {
    setNotice({ text });
    void processLoadHabits();
  };

  const openHabits = habits?.filter((habit) => !processIsEnded(habit)) ?? [];
  const endedHabits = habits?.filter(processIsEnded) ?? [];

  const sections = [
    { title: '프로젝트', items: goals?.filter(processIsOpen) ?? [] },
    { title: '끝낸 프로젝트', items: goals?.filter((goal) => !processIsOpen(goal)) ?? [] },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h1 className="text-3xl">목표</h1>
          <PageGuide page="목표" />
        </div>
        <AddTaskButton
          defaultDate={processToday()}
          onSaved={(text) => {
            setNotice({ text });
            void processLoad();
          }}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          {sections.map(
            ({ title, items }, index) =>
              (index === 0 || items.length > 0) && (
                <Fragment key={title}>
                  <Card>
                    <CardHeader>
                      <span className="flex items-center">
                        <CardTitle>{title}</CardTitle>
                        {index === 0 && items.length > 0 && <GoalHelp />}
                      </span>
                      {goals && index === 0 && (
                        <Button type="button" variant="outline" onClick={() => setIsAdding(true)}>
                          프로젝트 추가
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent>
                      {index === 0 && <LoadState name="프로젝트를" isLoaded={!!goals} isFailed={isFailed} onRetry={processLoad} />}
                      {goals && index === 0 && !items.length && (
                        <p className="text-muted-foreground">
                          이직 준비나 다이어트처럼 끝나는 날이 있는 목표를 추가해 보세요. 할 일을 연결하면 잘 가고 있는지 알려
                          드려요.
                        </p>
                      )}
                      {items.length > 0 && (
                        <ul className={LIST_CLASS}>
                          {items.map((goal) => {
                            const label = processGoalLabel(goal);
                            return (
                              <li key={goal.id}>
                                <Link
                                  to={`/goals/${goal.id}`}
                                  onClick={() => scrollTo(0, 0)}
                                  className="grid gap-3 p-4 hover:bg-accent/50"
                                >
                                  <span className="flex items-baseline justify-between gap-3">
                                    <strong className="min-w-0 text-lg wrap-anywhere">{goal.title}</strong>
                                    {label && (
                                      <span className={`shrink-0 text-sm font-semibold ${label.color}`}>{label.label}</span>
                                    )}
                                  </span>
                                  <GoalBar goal={goal} />
                                  <span className="flex justify-between gap-3 text-sm text-muted-foreground">
                                    <span>
                                      {processHasTarget(goal) && processNumberText(goal)}
                                      {!processHasTarget(goal) &&
                                        goal.percent !== null &&
                                        `할 일 ${goal.doneCount}/${goal.taskCount}개`}
                                      {goal.percent === null && (processIsOpen(goal) ? '할 일을 추가해 주세요' : '할 일 없음')},{' '}
                                      {processLongDate(goal.dueOn)}까지
                                    </span>
                                    {goal.percent !== null && <strong className="text-foreground">{goal.percent}%</strong>}
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                  {index === 0 && <StudyCard />}
                </Fragment>
              ),
          )}
        </div>
        <div className="grid min-w-0 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>꾸준히</CardTitle>
              {habits && <AddHabitButton onSaved={handleHabitSaved} />}
            </CardHeader>
            <CardContent>
              <LoadState name="습관을" isLoaded={!!habits} isFailed={isHabitFailed} onRetry={processLoadHabits} />
              {openHabits.length > 0 && <HabitList habits={openHabits} />}
              {habits?.every(({ isReading }) => isReading) && (
                <p className="text-muted-foreground">
                  운동이나 악기 연습처럼 꾸준히 이어 가는 습관과 취미를 추가해 보세요. 홈에서 한 번 눌러 체크해요.
                </p>
              )}
            </CardContent>
          </Card>
          {endedHabits.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>끝난 습관</CardTitle>
              </CardHeader>
              <CardContent>
                <HabitList habits={endedHabits} />
              </CardContent>
            </Card>
          )}
          <DdayCard onNotice={(text) => setNotice({ text })} />
          {goals && (
            <Link
              to="/body"
              className="flex min-h-14 items-center justify-between gap-3 rounded-md border bg-card px-4 hover:bg-accent/50"
            >
              <span>
                <strong>체성분</strong> <span className="text-sm text-muted-foreground">체중, 골격근량, 체지방량, 허리둘레</span>
              </span>
              <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
            </Link>
          )}
        </div>
      </div>
      {isAdding && <GoalDialog onClose={() => setIsAdding(false)} onSaved={(id) => navigate(`/goals/${id}`)} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
