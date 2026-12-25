import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { AddTaskButton } from './AddTaskButton';
import { LoadState } from './LoadState';
import { Notice } from './Notice';
import { processToday } from './task';
import { TaskList } from './TaskList';
import { useTasks } from './useTasks';

export const TasksPage = () => {
  const { tasks, isFailed, notice, setNotice, processLoad, handleCheck, handleReorder } = useTasks();
  const today = processToday();
  const stored = tasks?.filter(({ date, doneAt }) => !date && !doneAt) ?? [];
  const upcoming =
    tasks
      ?.filter(({ date, doneAt }) => date && date > today && !doneAt)
      .sort((a, b) => a.date!.localeCompare(b.date!)) ?? [];

  const handleSaved = (text: string) => {
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-8 px-5 py-6">
      <div className="grid gap-2">
        <Link to="/" className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          오늘
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl">나중에 할 일</h1>
          <AddTaskButton defaultDate={null} onSaved={handleSaved} />
        </div>
      </div>
      <LoadState isLoaded={!!tasks} isFailed={isFailed} onRetry={processLoad} />
      {tasks && (
        <>
          <section className="grid gap-3">
            <h2 className="text-xl">보관함</h2>
            {stored.length ? (
              <TaskList tasks={stored} onCheck={handleCheck} onReorder={handleReorder} onSaved={handleSaved} />
            ) : (
              <p className="text-muted-foreground">날짜를 정하지 않은 할 일이 여기에 모여요.</p>
            )}
          </section>
          <section className="grid gap-3">
            <h2 className="text-xl">다가오는 할 일</h2>
            {upcoming.length ? (
              <TaskList tasks={upcoming} hasDate onCheck={handleCheck} onReorder={handleReorder} onSaved={handleSaved} />
            ) : (
              <p className="text-muted-foreground">내일부터 할 일이 아직 없어요.</p>
            )}
          </section>
        </>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
