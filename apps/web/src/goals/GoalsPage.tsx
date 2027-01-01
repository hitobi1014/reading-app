import { Fragment, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { CareerLink } from '@/careers/CareerLink';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { OPTION_CLASS } from '@/components/option';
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
import { type Goal, processGoalRequest, processGoalTree, processIsOpen, processIsWaiting } from './goal';
import { GoalDialog } from './GoalDialog';
import { GoalHelp } from './GoalHelp';
import { GoalRow } from './GoalRow';

export const GoalsPage = () => {
  const navigate = useNavigate();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  /** 회사에서 맡은 프로젝트만 보거나 뺀다 */
  const [filter, setFilter] = useState<'ALL' | 'CAREER' | 'PERSONAL'>('ALL');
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

  const hasCareer = !!goals?.some(({ career }) => career);
  // 상위와 하위 가운데 하나만 경력이어도 그 줄기를 함께 보여 준다
  const processIsShown = ({ goal, children }: { goal: Goal; children: Goal[] }) =>
    !hasCareer || filter === 'ALL' || [goal, ...children].some(({ career }) => !!career === (filter === 'CAREER'));

  const openGoals = goals?.filter(processIsOpen) ?? [];
  const sections = [
    {
      title: '프로젝트',
      items: processGoalTree(openGoals).map(({ goal }) => ({
        goal,
        children: goals!.filter(({ parent }) => parent?.id === goal.id),
      })).filter(processIsShown),
    },
    {
      title: '끝낸 프로젝트',
      // 진행 중인 상위의 하위는 그 아래에 몇 개인지 나온다
      items: (goals ?? [])
        .filter((goal) => !processIsOpen(goal) && !openGoals.some(({ id }) => id === goal.parent?.id))
        .map((goal) => ({ goal, children: goals!.filter(({ parent }) => parent?.id === goal.id) }))
        .filter(processIsShown),
    },
  ];

  /** 시작한 하위만 펼치고 나머지는 몇 개인지만 보여 준다 */
  const processOpenChildren = (children: Goal[]) => {
    const started = children.filter((child) => processIsOpen(child) && !processIsWaiting(child));
    const rest = [
      { label: '시작 전', count: children.filter(processIsWaiting).length },
      { label: '완료', count: children.filter(({ status }) => status === 'DONE').length },
      { label: '그만둠', count: children.filter(({ status }) => status === 'DROPPED').length },
    ].filter(({ count }) => count > 0);
    return (
      children.length > 0 && (
        <ul className="*:before:mr-4 *:before:ml-5 *:before:block *:before:border-t *:before:border-border">
          {started.map((child) => (
            <li key={child.id}>
              <GoalRow goal={child} under="INDENTED" />
            </li>
          ))}
          {rest.length > 0 && (
            <li>
              <PageLink
                to={`/goals/${children[0].parent!.id}`}
                className="flex min-h-12 items-center justify-between gap-3 pr-4 pl-12.5 text-sm text-muted-foreground outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
              >
                {rest.map(({ label, count }) => `${label} ${count}개`).join(', ')}
                <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
              </PageLink>
            </li>
          )}
        </ul>
      )
    );
  };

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
                      {hasCareer && index === 0 && (
                        <fieldset className="grid grid-cols-3 gap-1">
                          <legend className="sr-only">프로젝트 모아 보기</legend>
                          {(
                            [
                              { value: 'ALL', label: '전체' },
                              { value: 'CAREER', label: '경력' },
                              { value: 'PERSONAL', label: '개인' },
                            ] as const
                          ).map(({ value, label }) => (
                            <label key={value} className={OPTION_CLASS}>
                              <input
                                type="radio"
                                name="goal-filter"
                                className="sr-only"
                                checked={filter === value}
                                onChange={() => setFilter(value)}
                              />
                              {label}
                            </label>
                          ))}
                        </fieldset>
                      )}
                      {hasCareer && index === 0 && !items.length && (
                        <p className="text-muted-foreground">
                          진행 중인 {filter === 'CAREER' && '경력 '}
                          {filter === 'PERSONAL' && '개인 '}프로젝트가 없어요.
                        </p>
                      )}
                      {goals && !hasCareer && index === 0 && !items.length && (
                        <p className="text-muted-foreground">
                          이직 준비나 다이어트처럼 끝나는 날이 있는 목표를 추가해 보세요. 할 일을 연결하면 잘 가고 있는지 알려
                          드려요.
                        </p>
                      )}
                      {items.length > 0 && (
                        <ul className={LIST_CLASS}>
                          {items.map(({ goal, children }) => (
                            <li key={goal.id}>
                              <GoalRow goal={goal} children={children} />
                              {index === 0 && processOpenChildren(children)}
                            </li>
                          ))}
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
          {goals && <CareerLink />}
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
