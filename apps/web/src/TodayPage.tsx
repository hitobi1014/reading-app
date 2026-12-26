import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { OPTION_CLASS } from '@/components/option';
import { ReadingBooks } from './books/ReadingBooks';
import { TodayNote } from './books/TodayNote';
import { BookshopScene } from './BookshopScene';
import { AddHabitButton } from './habits/AddHabitButton';
import { HabitList } from './habits/HabitList';
import { processIsActive, processIsDue, processLog } from './habits/habit';
import { useHabits } from './habits/useHabits';
import { LevelLink } from './level/LevelLink';
import { useLevel } from './level/useLevel';
import { PendingCard } from './PendingCard';
import { FocusList } from './plans/FocusList';
import { processThisWeek } from './plans/plan';
import { ReviewLink } from './plans/ReviewLink';
import { usePlan } from './plans/usePlan';
import { RecentGrass } from './stats/RecentGrass';
import { AddTaskButton } from './tasks/AddTaskButton';
import { LateTasksDialog } from './tasks/LateTasksDialog';
import { LoadState } from './tasks/LoadState';
import { Notice } from './tasks/Notice';
import { processAddDays, processIsDoneToday, processToday, processWeekday } from './tasks/task';
import { TaskList } from './tasks/TaskList';
import { useTasks } from './tasks/useTasks';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});

export const TodayPage = () => {
  const { tasks, isFailed, notice, setNotice, processLoad, handleCheck, handleReorder } = useTasks();
  const { habits, isFailed: isHabitFailed, processLoad: processLoadHabits, handleLog } = useHabits(setNotice);
  // 할 일이나 습관을 체크하면 집중할 목표의 숫자도 바뀐다
  const { plan, isFailed: isPlanFailed, processLoad: processLoadPlan } = usePlan('week', processThisWeek(), [tasks, habits]);
  const [isYesterday, setIsYesterday] = useState(false);
  const [isRestShown, setIsRestShown] = useState(false);
  /** 독서 기록이 바뀔 때마다 늘려 잔디를 새로 불러온다 */
  const [readingVersion, setReadingVersion] = useState(0);
  // 할 일, 습관, 독서 기록이 바뀌면 XP도 바뀐다
  const { level, isFailed: isLevelFailed, processLoad: processLoadLevel } = useLevel([tasks, habits, readingVersion]);
  const [isSorting, setIsSorting] = useState(false);
  const today = processToday();
  const late = tasks?.filter(({ date, doneAt }) => date && date < today && !doneAt) ?? [];
  // 날짜와 상관없이 오늘 끝낸 일은 오늘 한 일이다
  const todayTasks = tasks?.filter((task) => task.date === today || processIsDoneToday(task)) ?? [];
  const laterCount = tasks?.filter(({ date, doneAt }) => (!date || date > today) && !doneAt).length;
  const doneHabits = habits?.filter((habit) => processLog(habit, today)?.isDone) ?? [];
  const habitDate = isYesterday ? processAddDays(today, -1) : today;
  const activeHabits = habits?.filter((habit) => !habit.isPaused && processIsActive(habit, habitDate)) ?? [];
  // 쉬는 날에 한 것도 보여 준다
  const dueHabits = activeHabits.filter((habit) => processIsDue(habit, habitDate) || processLog(habit, habitDate));
  const restHabits = activeHabits.filter((habit) => !dueHabits.includes(habit));
  const hasOwnHabit = !!habits?.some(({ isReading }) => !isReading);
  const doneCount = todayTasks.filter(({ doneAt }) => doneAt).length + doneHabits.length;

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
      <BookshopScene bookCount={doneCount} level={level?.level} />
      <div className="mx-auto grid max-w-2xl gap-8 px-5 py-6">
        <div>
          <h1 className="text-3xl">{dateFormat.format(new Date())}</h1>
          {tasks && habits && (
            <p className="text-muted-foreground">
              {doneCount ? `오늘 끝낸 일이 책 ${doneCount}권으로 쌓였어요.` : '할 일을 끝내면 책이 한 권씩 쌓여요.'}
            </p>
          )}
        </div>
        <PendingCard />
        <LoadState name="레벨을" isLoaded={!!level} isFailed={isLevelFailed} onRetry={processLoadLevel} />
        {level && <LevelLink level={level} />}
        {[7, 1, 2].includes(processWeekday(today)) && <ReviewLink />}
        <LoadState isLoaded={!!tasks} isFailed={isFailed} onRetry={processLoad} />
        {late.length > 0 && (
          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">지난 할 일</h2>
              <Button type="button" variant="outline" onClick={() => setIsSorting(true)}>
                옮기거나 삭제
              </Button>
            </div>
            <TaskList tasks={late} hasDate onCheck={handleCheck} onSaved={handleSaved} />
          </section>
        )}
        <section className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl">할 일</h2>
            <AddTaskButton defaultDate={today} onSaved={handleSaved} />
          </div>
          {todayTasks.length > 0 && (
            <TaskList tasks={todayTasks} onCheck={handleCheck} onReorder={handleReorder} onSaved={handleSaved} />
          )}
          {tasks && !todayTasks.length && <p className="text-muted-foreground">오늘 할 일이 아직 없어요.</p>}
          <Link to="/tasks" className="flex min-h-12 items-center justify-between text-muted-foreground">
            나중에 할 일{!!laterCount && ` ${laterCount}개`}
            <ChevronRight aria-hidden="true" />
          </Link>
        </section>
        <ReadingBooks
          onChanged={(content) => {
            setNotice(content);
            setReadingVersion((version) => version + 1);
            void processLoadHabits();
          }}
        />
        <RecentGrass version={readingVersion} />
        <TodayNote />
        <section className="grid gap-3">
          <div className="flex min-h-12 items-center justify-between gap-3">
            <h2 className="text-xl">꾸준히</h2>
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
          </div>
          <LoadState name="습관을" isLoaded={!!habits} isFailed={isHabitFailed} onRetry={processLoadHabits} />
          {dueHabits.length > 0 && (
            <HabitList habits={dueHabits} back={{ to: '/', label: '오늘' }} date={habitDate} onLog={handleLog} />
          )}
          {!!habits?.length && !dueHabits.length && (
            <p className="text-muted-foreground">{isYesterday ? '어제' : '오늘'} 할 습관이 없어요.</p>
          )}
          {restHabits.length > 0 && (
            <>
              <Button
                type="button"
                variant="ghost"
                className="-mx-3 justify-between px-3 text-muted-foreground has-[>svg]:px-3"
                aria-expanded={isRestShown}
                onClick={() => setIsRestShown(!isRestShown)}
              >
                {isYesterday ? '어제' : '오늘'} 쉬는 습관 {restHabits.length}개
                <ChevronDown aria-hidden="true" className={isRestShown ? 'rotate-180' : ''} />
              </Button>
              {isRestShown && (
                <HabitList habits={restHabits} back={{ to: '/', label: '오늘' }} date={habitDate} onLog={handleLog} />
              )}
            </>
          )}
          {habits && !hasOwnHabit && (
            <p className="text-muted-foreground">운동이나 악기 연습처럼 이어 가고 싶은 일을 추가해 보세요.</p>
          )}
        </section>
        <section className="grid gap-3">
          <h2 className="text-xl">이번 주에 집중할 목표</h2>
          <LoadState name="집중할 목표를" isLoaded={!!plan} isFailed={isPlanFailed} onRetry={processLoadPlan} />
          {!!plan?.focuses.length && <FocusList focuses={plan.focuses} back={{ to: '/', label: '오늘' }} />}
          {plan && (
            <Link to="/plan" className="flex min-h-12 items-center justify-between text-muted-foreground">
              {plan.focuses.length ? '주간 플랜 보기' : '플랜에서 먼저 챙길 목표를 골라 보세요'}
              <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </section>
      </div>
      {isSorting && <LateTasksDialog tasks={late} onClose={() => setIsSorting(false)} onSaved={handleSaved} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </>
  );
};
