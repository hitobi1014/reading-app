import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { BookshopScene } from './BookshopScene';
import { AddTaskButton } from './tasks/AddTaskButton';
import { LateTasksDialog } from './tasks/LateTasksDialog';
import { LoadState } from './tasks/LoadState';
import { Notice } from './tasks/Notice';
import { processToday } from './tasks/task';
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
  const [isSorting, setIsSorting] = useState(false);
  const today = processToday();
  const late = tasks?.filter(({ date, doneAt }) => date && date < today && !doneAt) ?? [];
  // 날짜와 상관없이 오늘 끝낸 일은 오늘 한 일이다
  const todayTasks = tasks?.filter(({ date, doneAt }) => date === today || doneAt) ?? [];
  const laterCount = tasks?.filter(({ date, doneAt }) => (!date || date > today) && !doneAt).length;
  const doneCount = todayTasks.filter(({ doneAt }) => doneAt).length;

  const handleSaved = (text: string) => {
    setIsSorting(false);
    setNotice({ text });
    void processLoad();
  };

  return (
    <>
      <BookshopScene bookCount={doneCount} />
      <div className="mx-auto grid max-w-2xl gap-8 px-5 py-6">
        <div>
          <h1 className="text-3xl">{dateFormat.format(new Date())}</h1>
          {tasks && (
            <p className="text-muted-foreground">
              {doneCount ? `오늘 끝낸 일이 책 ${doneCount}권으로 쌓였어요.` : '할 일을 끝내면 책이 한 권씩 쌓여요.'}
            </p>
          )}
        </div>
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
      </div>
      {isSorting && <LateTasksDialog tasks={late} onClose={() => setIsSorting(false)} onSaved={handleSaved} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </>
  );
};
