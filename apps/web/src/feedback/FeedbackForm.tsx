import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { UPDATES } from '@/updates/updates';
import { FEEDBACK_TYPES, type FeedbackDraft, processType } from './feedback';

const MAX_CONTENT_LENGTH = 1000;

export const SENT_TEXT = '고마워요. 의견을 보냈어요.';

type Props = {
  /** 의견을 쓸 때 보던 화면의 이름 */
  page?: string;
  draft: FeedbackDraft;
  onChange: (draft: FeedbackDraft) => void;
  onSent: () => void;
};

export const FeedbackForm = ({ page, draft, onChange, onSent }: Props) => {
  const { type, content } = draft;
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  const isContentMissing = isTried && !content.trim();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSending) return;
    setError('');
    if (!content.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, content, page, appVersion: UPDATES[0].version }),
    }).catch(() => null);
    setIsSending(false);
    if (response?.ok) {
      setIsTried(false);
      return onSent();
    }
    setError(
      response?.status === 429
        ? '오늘은 의견을 많이 보냈어요. 내일 다시 보내 주세요.'
        : '의견을 보내지 못했어요. 쓴 내용은 그대로 있으니 연결을 확인하고 다시 눌러 주세요.',
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (!processIsSaveKey(event)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="grid gap-4">
      <fieldset className="grid grid-cols-3 gap-1">
        <legend className="sr-only">종류</legend>
        {FEEDBACK_TYPES.map(({ value, label }) => (
          <label key={value} className={OPTION_CLASS}>
            <input
              type="radio"
              name="feedback-type"
              className="sr-only"
              checked={type === value}
              onChange={() => onChange({ ...draft, type: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-1">
        <Textarea
          id="feedback-content"
          aria-label="내용"
          aria-invalid={isContentMissing || undefined}
          aria-describedby="feedback-content-error"
          placeholder={processType(type).placeholder}
          maxLength={MAX_CONTENT_LENGTH}
          value={content}
          onChange={(event) => onChange({ ...draft, content: event.target.value })}
          className="max-h-[30dvh] min-h-24"
        />
        <FieldError id="feedback-content-error" text={isContentMissing && '내용을 입력해 주세요.'} />
      </div>
      <p className="text-sm text-muted-foreground">
        {page ? `‘${page}’ 화면이라는 것과 기기 종류, 앱 버전도 함께 보내요.` : '기기 종류와 앱 버전도 함께 보내요.'}
      </p>
      <p role="alert" className="text-destructive empty:hidden">
        {error}
      </p>
      <Button type="submit" disabled={isSending} aria-keyshortcuts={SAVE_KEYS}>
        의견 보내기
        <SaveShortcut />
      </Button>
    </form>
  );
};
