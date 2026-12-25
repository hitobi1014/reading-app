import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DeleteButton } from './DeleteButton';
import { processDateText, processSavedText, processTaskRequest, processToday, processTomorrow, type Task, WEEKDAYS } from './task';

type Props = {
  /** 없으면 새 할 일을 추가한다 */
  task?: Task;
  defaultDate: string | null;
  onClose: () => void;
  onSaved: (text: string) => void;
};

const FIELD = 'h-12 w-full rounded-md border border-input bg-card px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

export const TaskDialog = ({ task, defaultDate, onClose, onSaved }: Props) => {
  const [title, setTitle] = useState(task?.title ?? '');
  const [date, setDate] = useState(task ? task.date : defaultDate);
  const [repeatRule, setRepeatRule] = useState(task?.repeatRule ?? null);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const [repeatType, repeatValue] = repeatRule?.split(':') ?? ['NONE'];

  const handleDate = (value: string | null) => {
    setDate(value);
    if (!value) setRepeatRule(null);
  };

  const handleRepeatType = (type: string) => {
    // 반복은 시작하는 날짜가 있어야 한다
    const start = date ?? processToday();
    if (type === 'NONE') return setRepeatRule(null);
    setDate(start);
    if (type === 'DAILY') setRepeatRule('DAILY');
    if (type === 'WEEKLY') setRepeatRule(`WEEKLY:${new Date(start).getUTCDay() || 7}`);
    if (type === 'MONTHLY') setRepeatRule(`MONTHLY:${new Date(start).getUTCDate()}`);
  };

  const handleWeekday = (weekday: string) => {
    const weekdays = repeatValue.split(',');
    const next = weekdays.includes(weekday) ? weekdays.filter((item) => item !== weekday) : [...weekdays, weekday].sort();
    // 요일은 하나 이상 골라야 한다
    if (next.length) setRepeatRule(`WEEKLY:${next.join(',')}`);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await processTaskRequest(task ? 'PATCH' : 'POST', task ? `/${task.id}` : '', { title, date, repeatRule });
    if (response?.ok) return onSaved(processSavedText(await response.json()));
    setMessage(
      response?.status === 404
        ? '이미 삭제한 할 일이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processTaskRequest('DELETE', `/${task!.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (response?.ok || response?.status === 404) return onSaved('할 일을 삭제했어요.');
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 삭제해 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{task ? '할 일 고치기' : '할 일 추가'}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid gap-5">
          <div className="grid gap-2">
            <label htmlFor="task-title">할 일</label>
            <Input
              id="task-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              autoFocus={!task}
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="task-date">날짜</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: '오늘', value: processToday() },
                { label: '내일', value: processTomorrow() },
                { label: '날짜 없음', value: null },
              ].map(({ label, value }) => (
                <Button
                  key={label}
                  type="button"
                  variant={date === value ? 'default' : 'outline'}
                  aria-pressed={date === value}
                  className="px-2"
                  onClick={() => handleDate(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <input
              id="task-date"
              type="date"
              value={date ?? ''}
              max="9999-12-31"
              onChange={(event) => handleDate(event.target.value || null)}
              className={FIELD}
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="task-repeat">반복</label>
            <select id="task-repeat" value={repeatType} onChange={(event) => handleRepeatType(event.target.value)} className={FIELD}>
              <option value="NONE">반복 안 함</option>
              <option value="DAILY">매일</option>
              <option value="WEEKLY">매주</option>
              <option value="MONTHLY">매월</option>
            </select>
            {repeatType === 'WEEKLY' && (
              <fieldset className="grid grid-cols-7 gap-1">
                <legend className="sr-only">반복할 요일</legend>
                {WEEKDAYS.map((label, index) => (
                  <label
                    key={label}
                    className="grid h-12 cursor-pointer place-items-center rounded-md border bg-card font-semibold outline-offset-2 outline-ring has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3"
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={repeatValue.split(',').includes(String(index + 1))}
                      onChange={() => handleWeekday(String(index + 1))}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            {repeatType === 'MONTHLY' && (
              <select
                aria-label="반복할 날"
                value={repeatValue}
                onChange={(event) => setRepeatRule(`MONTHLY:${event.target.value}`)}
                className={FIELD}
              >
                {Array.from({ length: 31 }, (_, index) => (
                  <option key={index} value={index + 1}>
                    {index + 1}일
                  </option>
                ))}
              </select>
            )}
            {repeatRule && date && (
              <p className="text-sm text-muted-foreground">
                첫 할 일은 {processDateText(date)}이고, 끝내면 다음 할 일이 생겨요.
                {repeatType === 'MONTHLY' && Number(repeatValue) > 28 && ' 그 달에 없는 날이면 마지막 날에 생겨요.'}
              </p>
            )}
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending || !title.trim()}>
            {task ? '바꾼 내용 저장' : '할 일 추가'}
          </Button>
          {task && (
            <DeleteButton
              question={task.repeatRule ? '이 할 일을 삭제할까요? 반복도 함께 끝나요.' : '이 할 일을 삭제할까요?'}
              isDisabled={isSending}
              onDelete={handleDelete}
            />
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
};
