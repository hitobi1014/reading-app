import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Command } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DatePicker } from './DatePicker';
import { DeleteButton } from './DeleteButton';
import { PriorityPicker } from './PriorityPicker';
import { RepeatPicker } from './RepeatPicker';
import { TagPicker } from './TagPicker';
import { processSavedText, processTaskRequest, processToday, type Task } from './task';
import { TitleField } from './TitleField';

type Props = {
  /** 없으면 새 할 일을 추가한다 */
  task?: Task;
  defaultDate: string | null;
  onClose: () => void;
  onSaved: (text: string) => void;
};

const MAX_TAG_COUNT = 10;
const isMac = /Mac/.test(navigator.platform);

export const TaskDialog = ({ task, defaultDate, onClose, onSaved }: Props) => {
  const descriptionField = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [date, setDate] = useState(task ? task.date : defaultDate);
  const [priority, setPriority] = useState(task?.priority ?? null);
  const [tags, setTags] = useState(task?.tags ?? []);
  const [repeatRule, setRepeatRule] = useState(task?.repeatRule ?? null);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isTagFailed, setIsTagFailed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const processLoadTags = async () => {
    const response = await fetch('/api/tags').catch(() => null);
    if (response?.ok) setAllTags(await response.json());
    else setIsTagFailed(true);
  };

  useEffect(() => {
    void processLoadTags();
  }, []);

  const handleDate = (value: string | null) => {
    setDate(value);
    if (!value) setRepeatRule(null);
  };

  const handleRepeat = (value: string | null) => {
    setRepeatRule(value);
    // 반복은 시작하는 날짜가 있어야 한다
    if (value && !date) setDate(processToday());
  };

  const handleAddTag = (name: string) => {
    if (tags.length >= MAX_TAG_COUNT) return setMessage(`태그는 ${MAX_TAG_COUNT}개까지 붙일 수 있어요.`);
    setTags([...tags, name]);
  };

  const handleRemoveTag = (name: string) => {
    setTags(tags.filter((item) => item !== name));
    // 방금 새로 만든 태그를 뺐다가 다시 고를 수 있게 한다
    if (!allTags.includes(name)) setAllTags([...allTags, name]);
  };

  const processSave = async () => {
    if (isSending || !title.trim()) return;
    setIsSending(true);
    const body = { title, description, date, priority, tags, repeatRule };
    const response = await processTaskRequest(task ? 'PATCH' : 'POST', task && `/${task.id}`, body);
    if (response?.ok) return onSaved(processSavedText(await response.json()));
    setMessage(
      response?.status === 404
        ? '이미 삭제한 할 일이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void processSave();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(isMac ? event.metaKey : event.ctrlKey) || event.repeat) return;
    event.preventDefault();
    void processSave();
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
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(event) => {
          if (!task) return;
          // 고칠 때는 제목이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{task ? '할 일 고치기' : '할 일 추가'}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <TitleField
              title={title}
              allTags={allTags}
              tags={tags}
              onChange={setTitle}
              onPriority={setPriority}
              onTag={handleAddTag}
              onEnter={() => descriptionField.current?.focus()}
            />
            <textarea
              ref={descriptionField}
              aria-label="설명"
              placeholder="설명"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              className="field-sizing-content block max-h-48 min-h-18 w-full resize-none bg-transparent px-3 pb-3 outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex min-w-0 flex-wrap gap-2">
            <DatePicker date={date} canClear onChange={handleDate} />
            <PriorityPicker priority={priority} onChange={setPriority} />
            <TagPicker allTags={allTags} tags={tags} isFailed={isTagFailed} onAdd={handleAddTag} onRemove={handleRemoveTag} />
            <RepeatPicker repeatRule={repeatRule} date={date} onChange={handleRepeat} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending || !title.trim()} aria-keyshortcuts={isMac ? 'Meta+Enter' : 'Control+Enter'}>
            {task ? '바꾼 내용 저장' : '할 일 추가'}
            {/* 키보드가 없는 폰에서는 보여 주지 않는다 */}
            <kbd aria-hidden="true" className="hidden items-center gap-1 font-sans text-sm opacity-80 pointer-fine:inline-flex">
              {isMac ? <Command className="size-3.5" /> : 'Ctrl'} Enter
            </kbd>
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
