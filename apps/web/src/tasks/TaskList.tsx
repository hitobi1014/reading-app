import { useState } from 'react';
import { Flag } from 'lucide-react';
import { PRIORITIES, processDateText, processFirstLine, processRepeatText, type Task } from './task';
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
              {task.description && (
                <span className="block truncate text-sm text-muted-foreground">{processFirstLine(task.description)}</span>
              )}
              <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground empty:hidden">
                {PRIORITIES.filter(({ value }) => value === task.priority).map(({ label, color }) => (
                  <span key={label} className={`flex items-center gap-1 font-semibold ${color}`}>
                    <Flag aria-hidden="true" className="size-3.5 fill-current" />
                    {label}
                  </span>
                ))}
                {hasDate && task.date && <span>{processDateText(task.date)}</span>}
                {task.repeatRule && <span>{processRepeatText(task.repeatRule)}</span>}
                {task.tags.slice(0, 3).map((name) => (
                  <span key={name} className="wrap-anywhere">
                    #{name}
                  </span>
                ))}
                {task.tags.length > 3 && <span>+{task.tags.length - 3}</span>}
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
