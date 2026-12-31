import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { HelpButton } from '@/components/HelpButton';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { processCancel, processSend } from '@/offline';
import { ChecklistField } from './ChecklistField';
import { DatePicker } from './DatePicker';
import { DeleteButton } from './DeleteButton';
import { GoalPicker } from './GoalPicker';
import { LazyDescriptionField } from './LazyDescriptionField';
import { PriorityPicker } from './PriorityPicker';
import { RepeatPicker } from './RepeatPicker';
import { TagPicker } from './TagPicker';
import { TimePicker } from './TimePicker';
import {
  MANY_POSTPONES,
  PRIORITIES,
  processRepeatPresets,
  processRepeatStart,
  processSavedText,
  processTaskRequest,
  processToday,
  type Task,
} from './task';
import { TitleField } from './TitleField';

type Props = {
  /** 없으면 새 할 일을 추가한다 */
  task?: Task;
  defaultTitle?: string;
  defaultDate: string | null;
  defaultGoal?: Task['goal'];
  defaultMilestone?: Task['milestone'];
  onClose: () => void;
  onSaved: (text: string) => void;
};

const MAX_TAG_COUNT = 10;
const MAX_DESCRIPTION_LENGTH = 2000;

export const TaskDialog = ({
  task,
  defaultTitle = '',
  defaultDate,
  defaultGoal = null,
  defaultMilestone = null,
  onClose,
  onSaved,
}: Props) => {
  const descriptionEditor = useRef<Editor>(null);
  const [title, setTitle] = useState(task?.title ?? defaultTitle);
  const [description, setDescription] = useState(task?.description ?? '');
  const [checklist, setChecklist] = useState(task?.checklist ?? []);
  const [date, setDate] = useState(task ? task.date : defaultDate);
  const [time, setTime] = useState(task?.time ?? null);
  const [priority, setPriority] = useState(task?.priority ?? null);
  const [tags, setTags] = useState(task?.tags ?? []);
  const [repeatRule, setRepeatRule] = useState(task?.repeatRule ?? null);
  const [goal, setGoal] = useState(task ? task.goal : defaultGoal);
  const [milestone, setMilestone] = useState(task ? task.milestone : defaultMilestone);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isTagFailed, setIsTagFailed] = useState(false);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isTypingTime, setIsTypingTime] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const canSave = !isSending && !isTypingDate && !isTypingTime;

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
    if (!value) {
      setTime(null);
      return setRepeatRule(null);
    }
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
    if (!canSave) return;
    if (!title.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return setMessage(`설명은 ${MAX_DESCRIPTION_LENGTH}자까지 쓸 수 있어요. 지금은 ${description.length}자예요.`);
    }
    setIsSending(true);
    const body = {
      title,
      description,
      checklist: checklist.filter((item) => item.title.trim()),
      date,
      time,
      priority,
      tags,
      repeatRule,
      goalId: goal?.id ?? null,
      milestoneId: milestone?.id ?? null,
    };
    const response = task
      ? await processTaskRequest('PATCH', `/${task.id}`, body)
      : await processSend('POST', '/api/tasks', { body, label: `할 일 ‘${title}’ 추가`, preview: { goal, milestone } });
    if (response?.ok) return onSaved(processSavedText(await response.json()));
    setMessage(
      response?.status === 404
        ? '이미 삭제한 할 일이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    void processSave();
  };

  const handleDelete = async () => {
    if (processCancel(task!.id)) return onSaved('할 일을 삭제했어요.');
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
          event.preventDefault();
          const dialog = event.currentTarget as HTMLElement;
          // 고칠 때는 제목이 모두 선택되거나 폰의 키보드가 바로 올라오지 않게 한다
          if (task) dialog.focus();
          // 그냥 두면 제목이 아니라 도움말 버튼에 초점이 간다
          else dialog.querySelector('input')?.focus();
        }}
      >
        <div className="flex items-center">
          <DialogTitle className="pr-0">{task ? '할 일 수정' : '할 일 추가'}</DialogTitle>
          <HelpButton name="할 일 쓰기">
            <p>제목에서 바로 고를 수 있어요.</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-semibold">!</dt>
              <dd>중요도</dd>
              <dt className="font-semibold">#</dt>
              <dd>태그</dd>
            </dl>
            <p className="mt-4">중요도는 중요한 일과 급한 일을 나눠요. 목록에서는 P1부터 위에 보여요.</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              {PRIORITIES.map(({ value, label, text, color }) => (
                <div key={value} className="contents">
                  <dt className={`font-semibold ${color}`}>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </HelpButton>
        </div>
        {/* form으로 만들면 제목에서 Enter만 눌러도 저장될 수 있다 */}
        <div className="grid min-w-0 gap-4">
          <div className="rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <TitleField
              className="w-full px-3 text-lg font-semibold"
              title={title}
              allTags={allTags}
              tags={tags}
              isMissing={isTried && !title.trim()}
              onChange={setTitle}
              onPriority={setPriority}
              onTag={handleAddTag}
              // commands.focus()는 한 박자 늦어서, 이어서 친 글자가 제목에 들어간다
              onEnter={() => descriptionEditor.current?.view.focus()}
            />
            <div className="px-3 py-1 has-[>:empty]:hidden">
              <FieldError id="title-error" text={isTried && !title.trim() && '할 일을 입력해 주세요.'} />
            </div>
            <LazyDescriptionField name="설명" description={description} editorRef={descriptionEditor} onChange={setDescription} />
          </div>
          {task && !task.doneAt && (task.postponeCount ?? 0) >= MANY_POSTPONES && (
            <p className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">
              {task.postponeCount}번 미룬 일이에요. 작은 일로 나눠 하나만 먼저 해 보세요. 지금 할 일이 아니면 날짜를 지워 보관함에
              두거나 삭제해도 괜찮아요.
            </p>
          )}
          <ChecklistField items={checklist} onChange={setChecklist} />
          <div className="flex min-w-0 flex-wrap gap-2">
            <DatePicker date={date} canClear onChange={handleDate} onTyping={setIsTypingDate} />
            {date && <TimePicker time={time} onChange={setTime} onTyping={setIsTypingTime} />}
            <PriorityPicker priority={priority} onChange={setPriority} />
            <TagPicker allTags={allTags} tags={tags} isFailed={isTagFailed} onAdd={handleAddTag} onRemove={handleRemoveTag} />
            <RepeatPicker repeatRule={repeatRule} date={date} onChange={handleRepeat} />
            <GoalPicker
              goal={goal}
              milestone={milestone}
              onChange={(newGoal, newMilestone) => {
                setGoal(newGoal);
                setMilestone(newMilestone);
              }}
            />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          {/* 폰에서는 저장 아래에 삭제, 넓은 화면에서는 저장 왼쪽에 삭제를 둔다 */}
          <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap">
            <Button type="button" className="sm:flex-1" disabled={!canSave} onClick={processSave} aria-keyshortcuts={SAVE_KEYS}>
              {task ? '바꾼 내용 저장' : '할 일 추가'}
              <SaveShortcut />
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
