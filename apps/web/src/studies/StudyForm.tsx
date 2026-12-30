import { type FormEvent, useState } from 'react';
import type { SearchItem } from '@/books/book';
import { BookCover } from '@/books/BookCover';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { GoalPicker } from '@/tasks/GoalPicker';
import { processToday } from '@/tasks/task';
import { processCount, processLink, processStudyRequest, type Study, STUDY_TYPES } from './study';

type Props = {
  type: Study['type'];
  /** 고칠 공부. 없으면 새로 추가한다 */
  study?: Study;
  /** YES24에서 고른 교재 */
  item?: SearchItem;
  defaultTitle?: string;
  /** 새 공부를 ‘예정’으로 두고 시작할지 */
  isPlanned?: boolean;
  onCancel: () => void;
  onSaved: (id: string) => void;
};

const UNITS = ['챕터', '쪽', '강'];
const CUSTOM = '직접 입력';

export const StudyForm = ({ type, study, item, defaultTitle = '', isPlanned, onCancel, onSaved }: Props) => {
  const today = processToday();
  // 종류를 바꿔도 단위를 직접 고르기 전에는 그 종류에 맞는 단위를 따라간다
  const defaultUnit = study?.unit ?? STUDY_TYPES.find(({ value }) => value === type)!.unit;
  const [title, setTitle] = useState(study?.title ?? item?.title ?? defaultTitle);
  const [pickedUnit, setPickedUnit] = useState<string | null>(null);
  const [customUnit, setCustomUnit] = useState(study && !UNITS.includes(study.unit) ? study.unit : '회');
  const [totalText, setTotalText] = useState(study?.total?.toString() ?? '');
  const [startOn, setStartOn] = useState(study ? study.startOn : isPlanned ? null : today);
  const [dueOn, setDueOn] = useState(study?.dueOn ?? null);
  const [materialText, setMaterialText] = useState(study?.materialUrl ?? item?.sourceUrl ?? '');
  const [noteText, setNoteText] = useState(study?.noteUrl ?? '');
  const [goal, setGoal] = useState(study?.goal ?? null);
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingDue, setIsTypingDue] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const unitOption = pickedUnit ?? (UNITS.includes(defaultUnit) ? defaultUnit : CUSTOM);
  const unit = unitOption === CUSTOM ? customUnit.trim() : unitOption;
  const total = processCount(totalText);
  const materialUrl = processLink(materialText);
  const noteUrl = processLink(noteText);
  const isTitleMissing = isTried && !title.trim();
  const isUnitMissing = isTried && !unit;
  // 시작한 공부의 시작일은 비울 수 없다. 기록이 없으면 다시 예정으로 되돌릴 수 있다
  const canPlan = !study || study.status === 'PLANNED' || (study.status === 'ACTIVE' && !study.dayCount);

  const processInputMessage = () => {
    if (Number.isNaN(total)) return '전체 분량은 18처럼 숫자로 써 주세요.';
    if (study && total !== null && total < study.position) {
      return `이미 ${study.position}${study.unit}까지 기록했어요. 전체 분량을 그 이상으로 써 주세요.`;
    }
    if (startOn && startOn > today) {
      return `시작일은 오늘까지 고를 수 있어요.${canPlan ? ' 나중에 시작한다면 ‘예정’을 골라 주세요.' : ''}`;
    }
    return startOn && dueOn && dueOn < startOn ? '목표일을 시작일과 같거나 뒤로 골라 주세요.' : '';
  };
  const inputMessage = processInputMessage();
  const canSave =
    !isSending && !inputMessage && !isTypingStart && !isTypingDue && materialUrl !== undefined && noteUrl !== undefined;

  const handleUnit = (value: string) => {
    setPickedUnit(value);
    // 쪽을 고르면 YES24의 쪽수를 채우고, 다른 단위로 바꾸면 채운 쪽수를 지운다
    if (!item?.total) return;
    if (value === '쪽' && !totalText) setTotalText(item.total.toString());
    if (value !== '쪽' && totalText === item.total.toString()) setTotalText('');
  };

  // 시작일이 비어 있으면 예정이다
  const handlePlanned = (isPicked: boolean) => {
    setStartOn(isPicked ? null : (study?.startOn ?? today));
    setIsTypingStart(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    if (!title.trim() || !unit) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const body = {
      title,
      type,
      unit,
      total,
      startOn,
      dueOn,
      materialUrl,
      noteUrl,
      goalId: goal?.id ?? null,
      ...(canPlan && { status: startOn ? 'ACTIVE' : 'PLANNED' }),
      ...(item && { author: item.author, isbn13: item.isbn13, coverUrl: item.coverUrl }),
    };
    const response = await processStudyRequest(study ? 'PATCH' : 'POST', study && `/${study.id}`, body);
    if (response?.ok) return onSaved(study ? study.id : (await response.json()).id);
    setMessage(
      response?.status === 404
        ? '이미 삭제한 공부예요. 창을 닫고 새로고침해 주세요.'
        : response?.status === 400
          ? '저장하지 못했어요. 쓴 내용을 확인해 주세요.'
          : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
      {item ? (
        <div className="flex gap-3">
          <BookCover title={item.title} coverUrl={item.coverUrl} className="w-14" />
          <div className="grid min-w-0 content-center gap-0.5">
            <p className="leading-snug font-semibold wrap-anywhere">{item.title}</p>
            <p className="text-sm wrap-anywhere text-muted-foreground">
              {[item.author, item.publisher].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-1">
          <label htmlFor="study-title" className="text-sm text-muted-foreground">
            이름
          </label>
          <Input
            id="study-title"
            aria-invalid={isTitleMissing || undefined}
            aria-describedby="study-title-error"
            placeholder={type === 'ETC' ? 'OPIC 말하기 연습' : undefined}
            autoComplete="off"
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <FieldError id="study-title-error" text={isTitleMissing && '이름을 입력해 주세요.'} />
        </div>
      )}
      <fieldset className="grid grid-cols-4 gap-1">
        <legend className="mb-1 text-sm text-muted-foreground">무엇으로 셀까요?</legend>
        {[...UNITS, CUSTOM].map((value) => (
          <label key={value} className={OPTION_CLASS}>
            <input
              type="radio"
              name="study-unit"
              className="sr-only"
              checked={unitOption === value}
              onChange={() => handleUnit(value)}
            />
            {value}
          </label>
        ))}
      </fieldset>
      {unitOption === CUSTOM && (
        <div className="grid gap-1">
          <label htmlFor="study-unit" className="text-sm text-muted-foreground">
            단위
          </label>
          <Input
            id="study-unit"
            aria-invalid={isUnitMissing || undefined}
            aria-describedby="study-unit-error"
            autoComplete="off"
            maxLength={10}
            value={customUnit}
            onChange={(event) => setCustomUnit(event.target.value)}
          />
          <FieldError id="study-unit-error" text={isUnitMissing && '세는 말을 입력해 주세요.'} />
        </div>
      )}
      <div className="grid gap-1">
        <label htmlFor="study-total" className="text-sm text-muted-foreground">
          전체 분량 (선택)
        </label>
        <span className="flex items-center gap-2">
          <Input
            id="study-total"
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            value={totalText}
            onChange={(event) => setTotalText(event.target.value)}
            className="tabular-nums"
          />
          <span className="shrink-0">{unit}</span>
        </span>
        {!totalText.trim() && (
          <p className="text-sm text-muted-foreground">비워 두면 진행률 없이 공부한 날과 메모만 쌓여요.</p>
        )}
      </div>
      {canPlan && (
        <fieldset className="grid grid-cols-2 gap-1">
          <legend className="mb-1 text-sm text-muted-foreground">상태</legend>
          {[
            { label: '공부 중', value: false },
            { label: '예정', value: true },
          ].map(({ label, value }) => (
            <label key={label} className={OPTION_CLASS}>
              <input
                type="radio"
                name="study-planned"
                className="sr-only"
                checked={!startOn === value}
                onChange={() => handlePlanned(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap gap-x-2 gap-y-4">
        {(startOn || !canPlan) && (
          <div className="grid content-start gap-1">
            <span className="text-sm text-muted-foreground">시작일</span>
            <DatePicker
              name="시작일"
              date={startOn}
              text={startOn ?? '날짜 없음'}
              shortcuts={[{ label: '오늘', value: today }]}
              onChange={setStartOn}
              onTyping={setIsTypingStart}
            />
          </div>
        )}
        <div className="grid content-start gap-1">
          <span className="text-sm text-muted-foreground">목표일 (선택)</span>
          <DatePicker
            name="목표일"
            date={dueOn}
            text={dueOn ?? '날짜 없음'}
            shortcuts={[]}
            canClear
            onChange={setDueOn}
            onTyping={setIsTypingDue}
          />
        </div>
      </div>
      {!item && (
        <div className="grid gap-1">
          <label htmlFor="study-material" className="text-sm text-muted-foreground">
            자료 링크 (선택)
          </label>
          <Input
            id="study-material"
            inputMode="url"
            autoComplete="off"
            aria-invalid={materialUrl === undefined || undefined}
            aria-describedby="study-material-error"
            placeholder="강의나 교재의 주소"
            maxLength={1900}
            value={materialText}
            onChange={(event) => setMaterialText(event.target.value)}
          />
          <FieldError id="study-material-error" text={materialUrl === undefined && 'example.com처럼 주소를 써 주세요.'} />
        </div>
      )}
      <div className="grid gap-1">
        <label htmlFor="study-note" className="text-sm text-muted-foreground">
          정리 링크 (선택)
        </label>
        <Input
          id="study-note"
          inputMode="url"
          autoComplete="off"
          aria-invalid={noteUrl === undefined || undefined}
          aria-describedby="study-note-error"
          placeholder="GitHub이나 노션 주소"
          maxLength={1900}
          value={noteText}
          onChange={(event) => setNoteText(event.target.value)}
        />
        <FieldError id="study-note-error" text={noteUrl === undefined && 'github.com/내계정처럼 주소를 써 주세요.'} />
      </div>
      <div className="grid justify-items-start gap-1">
        <p className="text-sm text-muted-foreground">프로젝트 (선택)</p>
        <GoalPicker goal={goal} onChange={(picked) => setGoal(picked)} />
      </div>
      <p role="alert" className="text-destructive empty:hidden">
        {inputMessage || message}
      </p>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" disabled={!canSave}>
          {study ? '바꾼 내용 저장' : '공부 추가'}
        </Button>
      </div>
    </form>
  );
};
