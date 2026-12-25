import { useState } from 'react';
import { AddTaskButton } from './tasks/AddTaskButton';
import { Notice, type NoticeContent } from './tasks/Notice';
import { processToday } from './tasks/task';

type Props = { title: string; text: string; canAddTask?: boolean };

export const UpcomingPage = ({ title, text, canAddTask }: Props) => {
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  return (
    <div className="mx-auto grid max-w-2xl gap-2 px-5 py-6">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="text-3xl">{title}</h1>
        {canAddTask && <AddTaskButton defaultDate={processToday()} onSaved={(saved) => setNotice({ text: saved })} />}
      </div>
      <p className="text-muted-foreground">{text}</p>
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
