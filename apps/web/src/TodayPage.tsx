import { useEffect, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageGuide } from '@/guide/PageGuide';
import { Button } from '@/components/ui/button';
import { CARD_LINK_CLASS } from '@/components/list';
import { OPTION_CLASS } from '@/components/option';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReadingBooks } from './books/ReadingBooks';
import { TodayNote } from './books/TodayNote';
import { PinnedDdays } from './ddays/PinnedDdays';
import { AddHabitButton } from './habits/AddHabitButton';
import { HabitList } from './habits/HabitList';
import { processIsActive, processIsDue, processLog } from './habits/habit';
import { useHabits } from './habits/useHabits';
import { LevelBadge } from './level/LevelBadge';
import { LevelLink } from './level/LevelLink';
import { useLevel } from './level/useLevel';
import { PendingCard } from './PendingCard';
import { FocusList } from './plans/FocusList';
import { processThisWeek } from './plans/plan';
import { ReviewLink } from './plans/ReviewLink';
import { usePlan } from './plans/usePlan';
import { TodayQuote } from './quotes/TodayQuote';
import { RecentGrass } from './stats/RecentGrass';
import { ActiveStudies } from './studies/ActiveStudies';
import { StartCard } from './guide/StartCard';
import { useStart } from './guide/useStart';
import { FoldSection } from './components/FoldSection';
import { useFold } from './components/useFold';
import { AddTaskButton } from './tasks/AddTaskButton';
import { LateTasksDialog } from './tasks/LateTasksDialog';
import { LoadState } from './tasks/LoadState';
import { Notice } from './tasks/Notice';
import { processAddDays, processIsDoneToday, processToday, processWeekday, type Task } from './tasks/task';
import { TaskList } from './tasks/TaskList';
import { useTasks } from './tasks/useTasks';
import { TodayCompanion } from './TodayCompanion';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});
// 폰에서는 날짜와 같은 줄에 레벨과 검색이 들어가게 요일을 줄인다
const shortDateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short' });

export const TodayPage = () => {
  const { tasks, heldIds, isFailed, notice, setNotice, processLoad, handleCheck, handleReorder } = useTasks();
  const { habits, heldIds: heldHabitIds, isFailed: isHabitFailed, processLoad: processLoadHabits, handleLog } = useHabits(setNotice);
  // 할 일이나 습관을 체크하면 집중할 목표의 숫자도 바뀐다
  const { plan, isFailed: isPlanFailed, processLoad: processLoadPlan } = usePlan('week', processThisWeek(), [tasks, habits]);
  const [params, setParams] = useSearchParams();
  // 앱 아이콘의 바로가기나 단축키로 열었으면 할 일(task), 독서 기록(reading), 공부 기록(study) 창을 함께 연다. 홈에서 단축키를 또 눌러도 열리게 센다
  const add = params.get('add');
  const [adding, setAdding] = useState({ type: '', count: 0 });
  const [isYesterday, setIsYesterday] = useState(false);
  const [isRestShown, setIsRestShown] = useState(false);
  const [isHabitDoneShown, setIsHabitDoneShown] = useState(false);
  /** 독서 기록이 바뀔 때마다 늘려 잔디를 새로 불러온다 */
  const [readingVersion, setReadingVersion] = useState(0);
  /** 공부 기록이 바뀔 때마다 늘린다 */
  const [studyVersion, setStudyVersion] = useState(0);
  // 할 일, 습관, 독서, 공부 기록이 바뀌면 XP도 바뀐다
  const { level, isFailed: isLevelFailed, processLoad: processLoadLevel } = useLevel([tasks, habits, readingVersion, studyVersion]);
  const { start, line: startLine, handleHide } = useStart([tasks, habits]);
  const [isDoneShown, setIsDoneShown] = useFold('isTodayDoneShown', false);
  const [isSorting, setIsSorting] = useState(false);
  const today = processToday();
  // 방금 체크한 것은 표시가 그려지는 동안 남은 일로 둔다
  const processIsOpen = ({ id, doneAt }: Pick<Task, 'id' | 'doneAt'>) => !doneAt || heldIds.includes(id);
  const late = tasks?.filter(({ id, date, doneAt }) => date && date < today && processIsOpen({ id, doneAt })) ?? [];
  // 날짜와 상관없이 오늘 끝낸 일은 오늘 한 일이다
  const todayTasks = tasks?.filter((task) => task.date === today || processIsDoneToday(task)) ?? [];
  const openTasks = todayTasks.filter((task) => processIsOpen(task) && !late.includes(task));
  const doneTasks = todayTasks.filter((task) => !processIsOpen(task));
  const laterCount = tasks?.filter(({ date, doneAt }) => (!date || date > today) && !doneAt).length;
  const habitDate = isYesterday ? processAddDays(today, -1) : today;
  const activeHabits = habits?.filter((habit) => !habit.isPaused && processIsActive(habit, habitDate)) ?? [];
  // 쉬는 날에 한 것도 보여 준다
  const dueHabits = activeHabits.filter((habit) => processIsDue(habit, habitDate) || processLog(habit, habitDate));
  const openHabits = dueHabits.filter((habit) => !processLog(habit, habitDate)?.isDone || heldHabitIds.includes(habit.id));
  const doneHabits = dueHabits.filter((habit) => !openHabits.includes(habit));
  const restHabits = activeHabits.filter((habit) => !dueHabits.includes(habit));
  const hasOwnHabit = !!habits?.some(({ isReading }) => !isReading);

  useEffect(() => {
    if (!add) return;
    setAdding(({ count }) => ({ type: add, count: count + 1 }));
    // 새로고침했을 때 창이 다시 열리지 않게 한다
    setParams({}, { replace: true });
  }, [add]);

  const handleSaved = (text: string) => {
    setIsSorting(false);
    setNotice({ text });
    void processLoad();
  };

  const handleHabitSaved = (text: string) => {
    setNotice({ text });
    void processLoadHabits();
  };

  return (
    <>
      <TodayCompanion tasks={tasks} habits={habits} level={level?.level} startLine={startLine} />
      <div className="@container mx-auto grid max-w-400 gap-4 px-5 py-6 lg:px-8">
        <div className="grid items-center gap-x-6 gap-y-3 @min-[68rem]:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex items-center">
            <h1 className="text-2xl whitespace-nowrap md:text-3xl">
              <span className="md:hidden">{shortDateFormat.format(new Date())}</span>
              <span className="hidden md:inline">{dateFormat.format(new Date())}</span>
            </h1>
            <PageGuide page="홈" />
            {level && <LevelBadge level={level} />}
            {/* PC에서는 왼쪽 메뉴에 있다 */}
            <Button asChild variant="ghost" size="icon" className="-mr-3 size-12 shrink-0 md:hidden">
              <Link to="/search" aria-label="검색" onClick={() => scrollTo(0, 0)}>
                <Search aria-hidden="true" className="size-6" />
              </Link>
            </Button>
          </div>
          <TodayQuote onNotice={setNotice} />
        </div>
        <LoadState name="레벨을" isLoaded={!!level} isFailed={isLevelFailed} onRetry={processLoadLevel} />
        <PendingCard />
        {start && (
          <StartCard
            start={start}
            onHide={async () => {
              if (!(await handleHide())) setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
            }}
            onSaved={handleSaved}
          />
        )}
        {[7, 1, 2].includes(processWeekday(today)) && <ReviewLink />}
        {/* 메뉴를 접으면 자리가 늘어나므로 화면이 아니라 이 칸의 너비로 열 수를 정한다.
            오늘 할 것을 앞에 두고, 하루에 한 번 훑는 것은 1열에서는 뒤로, 3열에서는 오른쪽 좁은 열로 보낸다 */}
        <div className="grid items-start gap-4 @3xl:grid-cols-2 @min-[68rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem] @min-[68rem]:grid-rows-[auto_1fr]">
          <div className="contents @3xl:*:col-span-2 @min-[68rem]:col-start-3 @min-[68rem]:grid @min-[68rem]:gap-4 @min-[68rem]:*:col-span-1">
            {/* 3열보다 좁으면 날짜 옆의 LevelBadge가 대신한다 */}
            {level && <LevelLink level={level} />}
            <PinnedDdays onChanged={(text) => setNotice({ text })} />
          </div>
          {/* 1열에서는 두 묶음을 풀어 할 일, 꾸준히, 공부와 독서, 목표 순서로 놓는다 */}
          <div className="contents @3xl:grid @3xl:min-w-0 @3xl:gap-4 @min-[68rem]:row-span-2 @min-[68rem]:row-start-1">
            {late.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>지난 할 일</CardTitle>
                  <Button type="button" variant="outline" onClick={() => setIsSorting(true)}>
                    옮기거나 삭제
                  </Button>
                </CardHeader>
                <CardContent>
                  <TaskList tasks={late} hasDate onCheck={handleCheck} onSaved={handleSaved} />
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle>할 일</CardTitle>
                <AddTaskButton
                  key={adding.count}
                  isOpenAtFirst={adding.type === 'task'}
                  defaultDate={today}
                  onSaved={handleSaved}
                />
              </CardHeader>
              <CardContent>
                <LoadState isLoaded={!!tasks} isFailed={isFailed} onRetry={processLoad} />
                {tasks && (
                  <TaskList tasks={openTasks} isDoneDayHidden onCheck={handleCheck} onReorder={handleReorder} onSaved={handleSaved} />
                )}
                {tasks && !openTasks.length && (
                  <p className="text-muted-foreground">
                    {doneTasks.length ? '오늘 할 일을 모두 끝냈어요.' : '오늘 할 일이 아직 없어요.'}
                  </p>
                )}
                {doneTasks.length > 0 && (
                  <FoldSection
                    isOpen={isDoneShown}
                    onToggle={() => setIsDoneShown(!isDoneShown)}
                    label={`오늘 완료한 할 일 ${doneTasks.length}개`}
                  >
                    <TaskList tasks={doneTasks} isDoneDayHidden onCheck={handleCheck} onSaved={handleSaved} />
                  </FoldSection>
                )}
                <Link to="/tasks" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
                  나중에 할 일{!!laterCount && ` ${laterCount}개`}, 완료한 할 일
                  <ChevronRight aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
            <Card className="order-3 @3xl:order-none">
              <CardHeader>
                <CardTitle>공부와 독서</CardTitle>
              </CardHeader>
              <div>
                <ActiveStudies
                  logRequest={adding.type === 'study' ? adding.count : 0}
                  onNotice={(content) => {
                    setNotice(content);
                    setStudyVersion((version) => version + 1);
                  }}
                />
                <ReadingBooks
                  logRequest={adding.type === 'reading' ? adding.count : 0}
                  onChanged={(content) => {
                    setNotice(content);
                    setReadingVersion((version) => version + 1);
                    void processLoadHabits();
                  }}
                />
              </div>
            </Card>
          </div>
          <div className="contents @3xl:grid @3xl:min-w-0 @3xl:gap-4 @min-[68rem]:row-span-2 @min-[68rem]:row-start-1">
            <Card className="order-2 @3xl:order-none">
              <CardHeader>
                <CardTitle>꾸준히</CardTitle>
                {hasOwnHabit && (
                  <fieldset className="flex gap-1">
                    <legend className="sr-only">체크할 날</legend>
                    {[
                      { label: '어제', value: true },
                      { label: '오늘', value: false },
                    ].map(({ label, value }) => (
                      <label key={label} className={`${OPTION_CLASS} px-4`}>
                        <input
                          type="radio"
                          name="habit-day"
                          className="sr-only"
                          checked={isYesterday === value}
                          onChange={() => setIsYesterday(value)}
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                )}
                {habits && !hasOwnHabit && <AddHabitButton onSaved={handleHabitSaved} />}
              </CardHeader>
              <CardContent>
                <LoadState name="습관을" isLoaded={!!habits} isFailed={isHabitFailed} onRetry={processLoadHabits} />
                {habits && (
                  <HabitList key={habitDate} habits={openHabits} back={{ to: '/', label: '홈' }} date={habitDate} onLog={handleLog} />
                )}
                {!!habits?.length && !dueHabits.length && (
                  <p className="text-muted-foreground">{isYesterday ? '어제' : '오늘'} 할 습관이 없어요.</p>
                )}
                {doneHabits.length > 0 && !openHabits.length && (
                  <p className="text-muted-foreground">{isYesterday ? '어제' : '오늘'} 할 습관을 모두 해냈어요.</p>
                )}
                {doneHabits.length > 0 && (
                  <FoldSection
                    isOpen={isHabitDoneShown}
                    onToggle={() => setIsHabitDoneShown(!isHabitDoneShown)}
                    label={`${isYesterday ? '어제' : '오늘'} 해낸 습관 ${doneHabits.length}개`}
                  >
                    <HabitList habits={doneHabits} back={{ to: '/', label: '홈' }} date={habitDate} onLog={handleLog} />
                  </FoldSection>
                )}
                {restHabits.length > 0 && (
                  <FoldSection
                    isOpen={isRestShown}
                    onToggle={() => setIsRestShown(!isRestShown)}
                    label={`${isYesterday ? '어제' : '오늘'} 쉬는 습관 ${restHabits.length}개`}
                  >
                    <HabitList habits={restHabits} back={{ to: '/', label: '홈' }} date={habitDate} onLog={handleLog} />
                  </FoldSection>
                )}
                {habits && !hasOwnHabit && (
                  <p className="text-muted-foreground">운동이나 악기 연습처럼 이어 가고 싶은 일을 추가해 보세요.</p>
                )}
              </CardContent>
            </Card>
            <Card className="order-4 @3xl:order-none">
              <CardHeader>
                <CardTitle>이번 주에 집중할 목표</CardTitle>
              </CardHeader>
              <CardContent>
                <LoadState name="집중할 목표를" isLoaded={!!plan} isFailed={isPlanFailed} onRetry={processLoadPlan} />
                {!!plan?.focuses.length && <FocusList focuses={plan.focuses} back={{ to: '/', label: '홈' }} />}
                {plan && (
                  <Link to="/plan" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
                    {plan.focuses.length ? '주간 플랜 보기' : '플랜에서 먼저 챙길 목표를 골라 보세요'}
                    <ChevronRight aria-hidden="true" />
                  </Link>
                )}
              </CardContent>
            </Card>
          </div>
          <div className="order-5 grid min-w-0 items-start gap-4 empty:hidden @3xl:order-none @3xl:col-span-2 @3xl:grid-cols-2 @min-[68rem]:col-span-1 @min-[68rem]:col-start-3 @min-[68rem]:grid-cols-1">
            <TodayNote />
            <RecentGrass version={readingVersion} />
          </div>
        </div>
      </div>
      {isSorting && <LateTasksDialog tasks={late} onClose={() => setIsSorting(false)} onSaved={handleSaved} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </>
  );
};
