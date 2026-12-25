import { useState } from 'react';
import { processDateText, processRepeatText, type Task } from './task';
import { TaskDialog } from './TaskDialog';

type Props = {
  tasks: Task[];
  hasDate?: boolean;
  onCheck: (task: Task, isDone: boolean) => void;
  onSaved: (text: string) => void;
};

export const TaskList = ({ tasks, hasDate, onCheck, onSaved }: Props) => {
  const [editing, setEditing] = useState<Task | null>(null);

  const handleSaved = (text: string) => {
    setEditing(null);
    onSaved(text);
  };

  return (
    <>
      <ul className="divide-y rounded-md border bg-card">
        {tasks.map((task) => (
          <li key={task.id} className="flex">
            <label className="grid w-13 shrink-0 cursor-pointer place-items-center">
              <input
                type="checkbox"
                aria-label={`${task.title} 끝내기`}
                checked={!!task.doneAt}
                onChange={(event) => onCheck(task, event.target.checked)}
                className="size-6 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
              />
            </label>
            <button
              type="button"
              aria-label={`${task.title} 고치기`}
              onClick={() => setEditing(task)}
              className="min-h-14 min-w-0 flex-1 cursor-pointer py-2 pr-4 text-left outline-ring focus-visible:outline-3"
            >
              <span className={`block wrap-anywhere ${task.doneAt ? 'text-muted-foreground line-through' : ''}`}>{task.title}</span>
              <span className="block text-sm text-muted-foreground empty:hidden">
                {[hasDate && task.date && processDateText(task.date), task.repeatRule && processRepeatText(task.repeatRule)]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <TaskDialog task={editing} defaultDate={null} onClose={() => setEditing(null)} onSaved={handleSaved} />
      )}
    </>
  );
};
