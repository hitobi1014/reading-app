import { type FormEvent, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { LoadState } from '@/tasks/LoadState';
import { UPDATES } from '@/updates/updates';
import { type Feedback, FEEDBACK_TYPES, type FeedbackStatus, type FeedbackType, processType } from './feedback';

const MAX_CONTENT_LENGTH = 1000;

const STATUS_TEXT: Record<FeedbackStatus, string> = { NEW: '보냈어요', CHECKED: '확인했어요', DONE: '반영했어요' };

const dateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });

type Props = {
  /** 반영된 의견을 확인했다. 메뉴의 점을 지운다 */
  onSeen: () => void;
};

export const FeedbackPage = ({ onSeen }: Props) => {
  const [feedbacks, setFeedbacks] = useState<Feedback[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [type, setType] = useState<FeedbackType>('BUG');
  const [content, setContent] = useState('');
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isContentMissing = isTried && !content.trim();

  const processLoad = async () => {
    const response = await fetch('/api/feedback').catch(() => null);
    setIsFailed(!response?.ok);
    if (response?.ok) setFeedbacks(await response.json());
  };

  useEffect(() => {
    void processLoad();
    // 실패하면 점이 남아 다음에 들어올 때 다시 지운다
    void fetch('/api/feedback/seen', { method: 'PUT' }).then(({ ok }) => ok && onSeen(), () => null);
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setError('');
    if (!content.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, content }),
    }).catch(() => null);
    if (response?.ok) {
      setContent('');
      setIsTried(false);
      setMessage('고마워요. 의견을 보냈어요.');
      await processLoad();
    } else {
      setError(
        response?.status === 429
          ? '오늘은 의견을 많이 보냈어요. 내일 다시 보내 주세요.'
          : '의견을 보내지 못했어요. 쓴 내용은 그대로 있으니 연결을 확인하고 다시 눌러 주세요.',
      );
    }
    setIsSending(false);
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/me" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          프로필
        </Link>
        <h1 className="text-3xl">의견 보내기</h1>
        <p className="mt-2 text-muted-foreground">불편했던 점이나 있으면 좋을 것을 편하게 적어 주세요.</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4">
              <fieldset className="grid grid-cols-3 gap-1">
                <legend className="mb-2">종류</legend>
                {FEEDBACK_TYPES.map(({ value, label }) => (
                  <label key={value} className={OPTION_CLASS}>
                    <input
                      type="radio"
                      name="feedback-type"
                      className="sr-only"
                      checked={type === value}
                      onChange={() => setType(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div className="grid gap-1">
                <label className="grid gap-2">
                  내용
                  <Textarea
                    aria-invalid={isContentMissing || undefined}
                    aria-describedby="feedback-content-error"
                    placeholder={processType(type).placeholder}
                    maxLength={MAX_CONTENT_LENGTH}
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    className="max-h-[50dvh] min-h-36"
                  />
                </label>
                <FieldError id="feedback-content-error" text={isContentMissing && '내용을 입력해 주세요.'} />
              </div>
              <p className="text-sm text-muted-foreground">원인을 찾을 수 있게 쓰는 기기와 브라우저 종류도 함께 보내요.</p>
              <p role="alert" className="text-destructive empty:hidden">
                {error}
              </p>
              <Button type="submit" disabled={isSending}>
                의견 보내기
              </Button>
              <p role="status" className="text-primary empty:hidden">
                {message}
              </p>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>내가 보낸 의견</CardTitle>
          </CardHeader>
          <CardContent>
            <LoadState name="보낸 의견을" isLoaded={!!feedbacks} isFailed={isFailed} onRetry={processLoad} />
            {feedbacks?.length === 0 && (
              <p className="text-muted-foreground">아직 보낸 의견이 없어요. 보내면 여기에서 확인했는지 볼 수 있어요.</p>
            )}
            {!!feedbacks?.length && (
              <ul className={`${LIST_CLASS} -mb-4`}>
                {feedbacks.map((feedback) => (
                  <li key={feedback.id} className="grid gap-1 px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-muted-foreground">
                        {processType(feedback.type).label}, {dateFormat.format(new Date(feedback.createdAt))}
                      </span>
                      <span className={feedback.status === 'NEW' ? 'text-muted-foreground' : 'font-semibold text-primary'}>
                        {STATUS_TEXT[feedback.status]}
                      </span>
                    </div>
                    <p className="wrap-anywhere whitespace-pre-line">{feedback.content}</p>
                    {UPDATES.filter(({ id }) => id === feedback.updateId).map(({ id, title }) => (
                      <Link
                        key={id}
                        to={`/updates/${id}`}
                        onClick={() => scrollTo(0, 0)}
                        className="flex min-h-12 items-center gap-1 font-semibold text-primary"
                      >
                        <span className="min-w-0 wrap-anywhere">{title}</span>
                        <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
                      </Link>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
