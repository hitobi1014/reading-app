import { type KeyboardEvent, lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { Command } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DatePicker } from './DatePicker';
import { DeleteButton } from './DeleteButton';
import { PriorityPicker } from './PriorityPicker';
import { RepeatPicker } from './RepeatPicker';
import { TagPicker } from './TagPicker';
import { processRepeatPresets, processRepeatStart, processSavedText, processTaskRequest, processToday, type Task } from './task';
import { TitleField } from './TitleField';

type Props = {
  /** 없으면 새 할 일을 추가한다 */
  task?: Task;
  defaultDate: string | null;
  onClose: () => void;
  onSaved: (text: string) => void;
};

// 편집기가 앱의 나머지만큼 커서, 할 일 창을 열 때만 불러온다
const DescriptionField = lazy(() =>
  import('./DescriptionField').then(
    (module) => ({ default: module.DescriptionField }),
    () => ({ default: () => <p className="px-3 pb-3 text-destructive">설명 칸을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.</p> }),
  ),
);

const MAX_TAG_COUNT = 10;
const MAX_DESCRIPTION_LENGTH = 2000;
const isMac = /Mac/.test(navigator.platform);

export const TaskDialog = ({ task, defaultDate, onClose, onSaved }: Props) => {
  const descriptionEditor = useRef<Editor>(null);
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
    if (!value) return setRepeatRule(null);
    // 매주 (토)처럼 날짜에 맞춰 고른 반복은 새 날짜를 따라간다
    const index = date ? processRepeatPresets(date).findIndex(({ rule }) => rule === repeatRule) : -1;
    if (index >= 0) setRepeatRule(processRepeatPresets(value)[index].rule);
  };

  const handleRepeat = (value: string | null) => {
    setRepeatRule(value);
    // 반복은 시작하는 날짜가 있어야 하고, 그 날짜도 반복하는 날이어야 한다
    if (value) setDate(processRepeatStart(value, date ?? processToday()));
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
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return setMessage(`설명은 ${MAX_DESCRIPTION_LENGTH}자까지 쓸 수 있어요. 지금은 ${description.length}자예요.`);
    }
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
        {/* form으로 만들면 제목에서 Enter만 눌러도 저장될 수 있다 */}
        <div className="grid min-w-0 gap-4">
          <div className="rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <TitleField
              title={title}
              allTags={allTags}
              tags={tags}
              onChange={setTitle}
              onPriority={setPriority}
              onTag={handleAddTag}
              // commands.focus()는 한 박자 늦어서, 이어서 친 글자가 제목에 들어간다
              onEnter={() => descriptionEditor.current?.view.focus()}
            />
            <Suspense fallback={<p className="min-h-18 px-3 text-muted-foreground">설명</p>}>
              <DescriptionField description={description} editorRef={descriptionEditor} onChange={setDescription} />
            </Suspense>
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
          {/* 폰에서는 저장 아래에 삭제, 넓은 화면에서는 저장 왼쪽에 삭제를 둔다 */}
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap">
            <Button
              type="button"
              className="sm:flex-1"
              disabled={isSending || !title.trim()}
              onClick={processSave}
              aria-keyshortcuts={isMac ? 'Meta+Enter' : 'Control+Enter'}
            >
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
