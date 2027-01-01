import { useEffect, useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { Fold } from '@/components/Fold';
import { Button } from '@/components/ui/button';
import { processSend } from '@/offline';
import { GoalPicker } from './GoalPicker';
import { PriorityPicker } from './PriorityPicker';
import { RepeatPicker } from './RepeatPicker';
import { TagPicker } from './TagPicker';
import { processRepeatStart, type Task } from './task';
import { TitleField } from './TitleField';

type Props = {
  date: string;
  /** 인터넷이 없어 기기에만 저장했으면 isPending이 true */
  onSaved: (task: Task, isPending: boolean) => void;
};

type Options = Pick<Task, 'priority' | 'tags' | 'repeatRule' | 'goal' | 'milestone'>;

const EMPTY_OPTIONS: Options = { priority: null, tags: [], repeatRule: null, goal: null, milestone: null };
const MAX_TAG_COUNT = 10;

/** 고른 날의 할 일을 한 줄로 쓰고 Enter를 눌러 이어서 추가한다 */
export const QuickAddTask = ({ date, onSaved }: Props) => {
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [isOpen, setIsOpen] = useState(false);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isTagFailed, setIsTagFailed] = useState(false);
  const [message, setMessage] = useState('');
  const { priority, tags, repeatRule, goal, milestone } = options;

  const processLoadTags = async () => {
    const response = await fetch('/api/tags').catch(() => null);
    if (response?.ok) setAllTags(await response.json());
    setIsTagFailed(!response?.ok);
  };

  useEffect(() => {
    void processLoadTags();
  }, []);

  const handleAddTag = (name: string) => {
    if (tags.length >= MAX_TAG_COUNT) return setMessage(`태그는 ${MAX_TAG_COUNT}개까지 붙일 수 있어요.`);
    setOptions({ ...options, tags: [...tags, name] });
    if (!allTags.includes(name)) setAllTags([...allTags, name]);
  };

  const processAdd = async () => {
    if (!title.trim()) return;
    // 저장을 기다리지 않고 다음 할 일을 쓸 수 있게 칸부터 비운다
    setTitle('');
    setOptions(EMPTY_OPTIONS);
    setMessage('');
    const response = await processSend('POST', '/api/tasks', {
      body: {
        title,
        date: repeatRule ? processRepeatStart(repeatRule, date) : date,
        priority,
        tags,
        repeatRule,
        goalId: goal?.id ?? null,
        milestoneId: milestone?.id ?? null,
      },
      label: `할 일 ‘${title}’ 추가`,
      preview: { goal, milestone },
    });
    if (response?.ok) return onSaved(await response.json(), response.status === 202);
    setMessage(`‘${title}’ 저장하지 못했어요. 연결을 확인하고 다시 추가해 주세요.`);
    // 그새 다음 할 일을 쓰고 있으면 덮어쓰지 않는다
    setTitle((current) => current || title);
    setOptions((current) => (current === EMPTY_OPTIONS ? options : current));
  };

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex items-center rounded-md border border-input bg-card pl-3 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
        <Plus aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        <TitleField
          title={title}
          allTags={allTags}
          tags={tags}
          placeholder="할 일 쓰고 Enter"
          className="w-0 flex-1 px-2"
          onChange={setTitle}
          onPriority={(value) => setOptions({ ...options, priority: value })}
          onTag={handleAddTag}
          onEnter={processAdd}
        />
        {title.trim() && (
          <Button
            type="button"
            className="px-4"
            // 폰의 키보드가 내려가지 않고 이어서 쓸 수 있게 한다
            onMouseDown={(event) => event.preventDefault()}
            onClick={({ currentTarget }) => {
              currentTarget.parentElement!.querySelector('input')!.focus();
              void processAdd();
            }}
          >
            추가
          </Button>
        )}
      </div>
      <p role="alert" className="text-destructive empty:hidden">
        {message}
      </p>
      {(isOpen || title.trim()) && (
        <Button
          type="button"
          variant="ghost"
          aria-expanded={isOpen}
          className="-ml-2 justify-self-start px-2 font-normal text-muted-foreground has-[>svg]:px-2"
          onClick={() => setIsOpen(!isOpen)}
        >
          <ChevronDown aria-hidden="true" className={`transition-[rotate] ${isOpen ? 'rotate-180' : ''}`} />
          {isOpen ? '접기' : '반복, 태그, 프로젝트도 정하기'}
        </Button>
      )}
      <Fold isOpen={isOpen}>
        <div className="flex min-w-0 flex-wrap gap-2">
          <RepeatPicker repeatRule={repeatRule} date={date} onChange={(value) => setOptions({ ...options, repeatRule: value })} />
          <TagPicker
            allTags={allTags}
            tags={tags}
            isFailed={isTagFailed}
            onAdd={handleAddTag}
            onRemove={(name) => setOptions({ ...options, tags: tags.filter((item) => item !== name) })}
          />
          <GoalPicker
            goal={goal}
            milestone={milestone}
            onChange={(newGoal, newMilestone) => setOptions({ ...options, goal: newGoal, milestone: newMilestone })}
          />
          <PriorityPicker priority={priority} onChange={(value) => setOptions({ ...options, priority: value })} />
        </div>
      </Fold>
    </div>
  );
};
