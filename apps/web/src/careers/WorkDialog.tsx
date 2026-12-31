import { type FormEvent, useEffect, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { type Goal, processAddMonths, processGoalName, processGoalRequest } from '@/goals/goal';
import { DatePicker } from '@/tasks/DatePicker';
import { DeleteButton } from '@/tasks/DeleteButton';
import { LoadState } from '@/tasks/LoadState';
import { processAddDays, processToday } from '@/tasks/task';
import { BadgeInput, processAddNames } from './BadgeInput';
import { type Career, type CareerWork, processCareerRequest } from './career';

type Props = {
  career: Career;
  /** 없으면 새로 추가하거나 있는 프로젝트를 잇는다 */
  work?: CareerWork;
  /** 전에 쓴 기술 */
  skillNames: string[];
  onClose: () => void;
  onSaved: (text: string) => void;
};

const TEXTS = [
  { key: 'summary', label: '개요', placeholder: '어떤 프로젝트인가요?', maxLength: 1000 },
  { key: 'duties', label: '주요 업무', placeholder: '한 줄에 하나씩 써 주세요', maxLength: 3000 },
  { key: 'results', label: '주요 성과', placeholder: '예: 조회 시간 4.2초 → 0.8초', maxLength: 3000 },
] as const;

export const WorkDialog = ({ career, work, skillNames, onClose, onSaved }: Props) => {
  const today = processToday();
  const [isConnecting, setIsConnecting] = useState(false);
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [goalId, setGoalId] = useState('');
  const [title, setTitle] = useState(work?.title ?? '');
  const [startOn, setStartOn] = useState(work?.startOn ?? career.startOn);
  const [endOn, setEndOn] = useState(
    work ? (work.endOn ?? work.dueOn) : career.endOn && career.endOn > career.startOn ? career.endOn : processAddMonths(today, 3),
  );
  /** 있는 프로젝트를 고칠 때는 이미 끝난 것인지에 따라 날짜의 뜻이 다르다 */
  const [isDone, setIsDone] = useState(!!work?.endOn);
  const [role, setRole] = useState(work?.role ?? '');
  const [texts, setTexts] = useState({ summary: work?.summary ?? '', duties: work?.duties ?? '', results: work?.results ?? '' });
  const [skills, setSkills] = useState(work?.skills ?? []);
  const [skillText, setSkillText] = useState('');
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingEnd, setIsTypingEnd] = useState(false);
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const savedId = work?.id ?? goalId;
  const options = goals?.filter((goal) => !goal.career && goal.status !== 'DROPPED') ?? [];

  const processLoadGoals = async () => {
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  useEffect(() => {
    if (isConnecting && !goals) void processLoadGoals();
  }, [isConnecting]);

  const handlePick = (id: string) => {
    const goal = options.find((item) => item.id === id);
    setGoalId(id);
    if (!goal) return;
    setTitle(goal.title);
    setStartOn(goal.startOn);
    setEndOn(goal.doneOn ?? goal.dueOn);
    setIsDone(goal.status === 'DONE');
  };

  const processInputMessage = () => {
    if (endOn <= startOn) return '끝나는 날을 시작일보다 뒤로 골라 주세요.';
    return isDone && endOn > today ? '완료한 프로젝트라 끝난 날은 오늘까지 고를 수 있어요.' : '';
  };
  const inputMessage = processInputMessage();

  const processNote = () => {
    if (inputMessage) return '';
    if (!savedId && endOn < today) return '지난 날짜라서 완료한 프로젝트로 추가돼요.';
    if (startOn < career.startOn || (career.endOn && endOn > career.endOn)) return '회사를 다닌 기간을 벗어나요. 그대로 저장할 수 있어요.';
    return '';
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isConnecting && !goalId) return setMessage('이을 프로젝트를 골라 주세요.');
    if (!title.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    setMessage('');
    // 쓰고 나서 바로 저장해도 마지막 기술이 빠지지 않게 한다
    const body = { title, startOn, endOn, role, ...texts, skills: processAddNames(skills, skillText, skillNames) };
    const path = `/${career.id}/works`;
    const response = savedId
      ? await processCareerRequest('PUT', `${path}/${savedId}`, body)
      : await processCareerRequest('POST', path, body);
    if (response?.ok) return onSaved(work ? '바꾼 내용을 저장했어요.' : `‘${title.trim()}’ 프로젝트를 추가했어요.`);
    setMessage(
      response?.status === 404
        ? '이미 삭제한 경력이나 프로젝트예요. 쓴 내용을 복사한 뒤 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleDisconnect = async () => {
    setIsSending(true);
    const response = await processCareerRequest('DELETE', `/${career.id}/works/${work!.id}`);
    if (response?.ok || response?.status === 404) return onSaved('경력에서 뺐어요. 프로젝트는 목표에 남아 있어요.');
    setMessage('빼지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        // 길게 쓰던 내용이 바깥을 잘못 눌러 사라지지 않게 한다
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          if (!work) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>{work ? '맡은 프로젝트 수정' : '맡은 프로젝트 추가'}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          {!work && (
            <fieldset className="grid grid-cols-2 gap-1">
              <legend className="sr-only">추가하는 방법</legend>
              {[
                { value: false, label: '새로 만들기' },
                { value: true, label: '있는 프로젝트 연결' },
              ].map(({ value, label }) => (
                <label key={label} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="work-connect"
                    className="sr-only"
                    checked={isConnecting === value}
                    onChange={() => {
                      setIsConnecting(value);
                      setGoalId('');
                      setIsDone(false);
                      setMessage('');
                    }}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {isConnecting && (
            <>
              <LoadState name="프로젝트를" isLoaded={!!goals} isFailed={isFailed} onRetry={processLoadGoals} />
              {goals && !options.length && (
                <p className="text-muted-foreground">연결할 프로젝트가 없어요. ‘새로 만들기’에서 추가해 주세요.</p>
              )}
              {options.length > 0 && (
                <label className="grid gap-1">
                  <span className="text-sm text-muted-foreground">연결할 프로젝트</span>
                  <select
                    value={goalId}
                    onChange={(event) => handlePick(event.target.value)}
                    className="h-12 w-full min-w-0 cursor-pointer rounded-md border border-input bg-card px-3 outline-ring focus-visible:outline-3"
                  >
                    <option value="" disabled>
                      골라 주세요
                    </option>
                    {options.map((goal) => (
                      <option key={goal.id} value={goal.id}>
                        {processGoalName(goal)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          <div className={isConnecting && !goalId ? 'hidden' : 'grid min-w-0 gap-4'}>
            <div className="grid gap-1">
              <label htmlFor="work-title" className="text-sm text-muted-foreground">
                이름
              </label>
              <Input
                id="work-title"
                aria-invalid={(isTried && !title.trim()) || undefined}
                aria-describedby="work-title-error"
                maxLength={100}
                autoComplete="off"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <FieldError id="work-title-error" text={isTried && !title.trim() && '이름을 입력해 주세요.'} />
            </div>
            <div className="grid gap-1">
              <div className="flex flex-wrap gap-x-2 gap-y-4">
                <div className="grid content-start gap-1">
                  <span className="text-sm text-muted-foreground">시작일</span>
                  <DatePicker
                    name="시작일"
                    date={startOn}
                    text={startOn}
                    shortcuts={[
                      { label: '입사한 날', value: career.startOn },
                      { label: '오늘', value: today },
                    ]}
                    onChange={(date) => date && setStartOn(date)}
                    onTyping={setIsTypingStart}
                  />
                </div>
                <div className="grid content-start gap-1">
                  <span className="text-sm text-muted-foreground">{isDone ? '끝난 날' : '끝나는 날'}</span>
                  <DatePicker
                    name={isDone ? '끝난 날' : '끝나는 날'}
                    date={endOn}
                    text={endOn}
                    shortcuts={[
                      ...(career.endOn ? [{ label: '퇴사한 날', value: career.endOn }] : []),
                      { label: '어제', value: processAddDays(today, -1) },
                      ...(isDone ? [] : [{ label: '3개월 뒤', value: processAddMonths(today, 3) }]),
                    ]}
                    onChange={(date) => date && setEndOn(date)}
                    onTyping={setIsTypingEnd}
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground empty:hidden">{processNote()}</p>
            </div>
            <BadgeInput
              label="기술 (선택)"
              names={skills}
              known={skillNames}
              placeholder="예: Java"
              text={skillText}
              onText={setSkillText}
              onChange={setSkills}
            />
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">역할과 규모 (선택)</span>
              <Input
                placeholder="예: 백엔드 개발, 8명 중 서버 3명"
                maxLength={200}
                autoComplete="off"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              />
            </label>
            {TEXTS.map(({ key, label, placeholder, maxLength }) => (
              <label key={key} className="grid gap-1">
                <span className="text-sm text-muted-foreground">{label} (선택)</span>
                <Textarea
                  placeholder={placeholder}
                  maxLength={maxLength}
                  value={texts[key]}
                  onChange={(event) => setTexts({ ...texts, [key]: event.target.value })}
                  className="max-h-[40dvh] min-h-19"
                />
              </label>
            ))}
            <p className="text-sm text-muted-foreground">고객 정보나 회사 기밀은 적지 마세요.</p>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {(!isConnecting || goalId) && inputMessage ? inputMessage : message}
          </p>
          <div className="flex flex-wrap justify-between gap-2">
            {work && (
              <DeleteButton
                label="경력에서 빼기"
                question="이력서에 쓸 내용이 삭제돼요. 프로젝트와 할 일은 목표에, 한 일은 경력에 남아요."
                isDisabled={isSending}
                onDelete={handleDisconnect}
              />
            )}
            <Button type="submit" className="flex-1" disabled={isSending || isTypingStart || isTypingEnd || !!inputMessage}>
              {work ? '바꾼 내용 저장' : isConnecting ? '프로젝트 연결' : '프로젝트 추가'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
