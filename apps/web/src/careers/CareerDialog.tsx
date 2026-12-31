import { type FormEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import { DeleteButton } from '@/tasks/DeleteButton';
import { processAddDays, processToday } from '@/tasks/task';
import { type Career, EMPLOYMENTS, processCareerRequest } from './career';

type Props = {
  /** 없으면 새 경력을 추가한다 */
  career?: Career;
  onClose: () => void;
  onSaved: (id: string) => void;
  onDeleted?: () => void;
};

const processMonthDay = (date: string, isEnd: boolean) => {
  const [year, month] = date.split('-').map(Number);
  return isEnd ? new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) : `${date.slice(0, 8)}01`;
};

export const CareerDialog = ({ career, onClose, onSaved, onDeleted }: Props) => {
  const [company, setCompany] = useState(career?.company ?? '');
  const [employment, setEmployment] = useState(career?.employment ?? 'FULL_TIME');
  const [role, setRole] = useState(career?.role ?? '');
  const [startOn, setStartOn] = useState<string | null>(career?.startOn ?? null);
  const [endOn, setEndOn] = useState<string | null>(career?.endOn ?? null);
  const [isTypingStart, setIsTypingStart] = useState(false);
  const [isTypingEnd, setIsTypingEnd] = useState(false);
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const today = processToday();

  const processInputMessage = () => {
    if (startOn && startOn > today) return '시작일은 오늘까지 고를 수 있어요.';
    return startOn && endOn && endOn < startOn ? '종료일을 시작일과 같거나 뒤로 골라 주세요.' : '';
  };
  const inputMessage = processInputMessage();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!company.trim() || !role.trim() || !startOn) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const body = { company, employment, role, startOn, endOn };
    const response = await processCareerRequest(career ? 'PUT' : 'POST', career && `/${career.id}`, body);
    if (response?.ok) return onSaved(career ? career.id : (await response.json()).id);
    setMessage(
      response?.status === 404
        ? '이미 삭제한 경력이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  const handleDelete = async () => {
    setIsSending(true);
    const response = await processCareerRequest('DELETE', `/${career!.id}`);
    if (response?.ok || response?.status === 404) return onDeleted!();
    setMessage('삭제하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{career ? '경력 수정' : '경력 추가'}</DialogTitle>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <div className="grid gap-1">
            <label htmlFor="career-company" className="text-sm text-muted-foreground">
              회사
            </label>
            <Input
              id="career-company"
              aria-invalid={(isTried && !company.trim()) || undefined}
              aria-describedby="career-company-error"
              placeholder="프리랜서면 일한 곳"
              maxLength={100}
              autoComplete="off"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
            <FieldError id="career-company-error" text={isTried && !company.trim() && '회사 이름을 입력해 주세요.'} />
          </div>
          <fieldset className="grid grid-cols-4 gap-1">
            <legend className="mb-1 text-sm text-muted-foreground">고용 형태</legend>
            {EMPLOYMENTS.map(({ value, label }) => (
              <label key={value} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="career-employment"
                  className="sr-only"
                  checked={employment === value}
                  onChange={() => setEmployment(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-1">
            <label htmlFor="career-role" className="text-sm text-muted-foreground">
              역할
            </label>
            <Input
              id="career-role"
              aria-invalid={(isTried && !role.trim()) || undefined}
              aria-describedby="career-role-error"
              placeholder="예: 백엔드 개발"
              maxLength={100}
              autoComplete="off"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            />
            <FieldError id="career-role-error" text={isTried && !role.trim() && '역할을 입력해 주세요.'} />
          </div>
          <div className="grid gap-1">
            <div className="flex flex-wrap gap-x-2 gap-y-4">
              <div className="grid content-start gap-1">
                <span className="text-sm text-muted-foreground">시작일</span>
                <DatePicker
                  name="시작일"
                  date={startOn}
                  text={startOn ?? '시작일'}
                  shortcuts={[
                    { label: '오늘', value: today },
                    { label: '이 달 1일', value: processMonthDay(startOn ?? today, false) },
                  ]}
                  isMissing={isTried && !startOn}
                  onChange={setStartOn}
                  onTyping={setIsTypingStart}
                />
              </div>
              <div className="grid content-start gap-1">
                <span className="text-sm text-muted-foreground">종료일 (선택)</span>
                <DatePicker
                  name="종료일"
                  date={endOn}
                  text={endOn ?? '종료일'}
                  shortcuts={[
                    { label: '어제', value: processAddDays(today, -1) },
                    { label: '이 달 말일', value: processMonthDay(endOn ?? today, true) },
                  ]}
                  canClear
                  onChange={setEndOn}
                  onTyping={setIsTypingEnd}
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              종료일을 비우면 재직 중이에요. 날을 모르면 그 달의 1일이나 말일로 써 주세요.
            </p>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {inputMessage || message}
          </p>
          <div className="flex flex-wrap justify-between gap-2">
            {career && (
              <DeleteButton
                question={`한 일 ${career.logs.length}개와 이력서에 쓸 내용도 함께 삭제돼요. 맡은 프로젝트 ${career.works.length}개는 목표에 남아요. 되돌릴 수 없어요.`}
                isDisabled={isSending}
                onDelete={handleDelete}
              />
            )}
            <Button type="submit" className="flex-1" disabled={isSending || isTypingStart || isTypingEnd || !!inputMessage}>
              {career ? '바꾼 내용 저장' : '경력 추가'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
