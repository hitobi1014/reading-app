import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { processPlainText } from '@/components/markdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { UPDATES } from '@/updates/updates';
import { EMPTY_DRAFT, type Feedback, type FeedbackStatus, processType } from './feedback';
import { FeedbackForm, SENT_TEXT } from './FeedbackForm';

const STATUS_TEXT: Record<FeedbackStatus, string> = { NEW: '보냈어요', CHECKED: '확인했어요', DONE: '반영했어요' };

const dateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });

type Props = {
  /** 반영된 의견을 확인했다. 메뉴의 점을 지운다 */
  onSeen: () => void;
};

export const FeedbackPage = ({ onSeen }: Props) => {
  const [feedbacks, setFeedbacks] = useState<Feedback[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [message, setMessage] = useState('');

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
            <FeedbackForm
              draft={draft}
              onChange={(next) => {
                setMessage('');
                setDraft(next);
              }}
              onSent={() => {
                setDraft(EMPTY_DRAFT);
                setMessage(SENT_TEXT);
                void processLoad();
              }}
            />
            <p role="status" className="text-primary empty:hidden">
              {message}
            </p>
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
                    <p className="wrap-anywhere whitespace-pre-wrap">{processPlainText(feedback.content)}</p>
                    {UPDATES.filter(({ id }) => id === feedback.updateId).map(({ id, title }) => (
                      <PageLink
                        key={id}
                        to={`/updates/${id}`}
                        className="flex min-h-12 items-center gap-1 font-semibold text-primary"
                      >
                        <span className="min-w-0 wrap-anywhere">{title}</span>
                        <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
                      </PageLink>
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
