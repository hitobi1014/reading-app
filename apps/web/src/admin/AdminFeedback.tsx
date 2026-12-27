import { useEffect, useState } from 'react';
import { LIST_CLASS } from '@/components/list';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { type Feedback, type FeedbackStatus, processType } from '@/feedback/feedback';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';

type AdminFeedbackItem = Feedback & { device: string | null; user: { nickname: string } };

type Props = { onNewCountChange: (count: number) => void };

const STATUSES: { value: FeedbackStatus; label: string; empty: string }[] = [
  { value: 'NEW', label: '새 의견', empty: '새 의견이 없어요.' },
  { value: 'CHECKED', label: '확인함', empty: '확인만 하고 아직 반영하지 않은 의견이 없어요.' },
  { value: 'DONE', label: '반영함', empty: '아직 반영한 의견이 없어요.' },
];

const ACTIONS: { status: FeedbackStatus; label: string; notice: string }[] = [
  { status: 'CHECKED', label: '확인했어요', notice: '확인함으로 옮겼어요.' },
  { status: 'DONE', label: '반영했어요', notice: '반영함으로 옮겼어요.' },
];

const dayFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const processTimeText = (createdAt: string) => {
  const day = dayFormat.format(new Date(createdAt));
  return `${day === dayFormat.format(new Date()) ? '오늘' : day} ${timeFormat.format(new Date(createdAt))}`;
};

export const AdminFeedback = ({ onNewCountChange }: Props) => {
  const [feedbacks, setFeedbacks] = useState<AdminFeedbackItem[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [status, setStatus] = useState<FeedbackStatus>('NEW');
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const processLoad = async () => {
    const response = await fetch('/api/admin/feedback').catch(() => null);
    setIsFailed(!response?.ok);
    if (!response?.ok) return;
    const loaded: AdminFeedbackItem[] = await response.json();
    setFeedbacks(loaded);
    onNewCountChange(loaded.filter((feedback) => feedback.status === 'NEW').length);
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const processUpdate = async (id: string, next: FeedbackStatus) => {
    setIsSending(true);
    const response = await fetch(`/api/admin/feedback/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    }).catch(() => null);
    if (response) await processLoad();
    setIsSending(false);
    if (response?.ok) return true;
    setNotice({
      text:
        response?.status === 404
          ? '보낸 사람이 계정을 삭제해 의견도 지워졌어요.'
          : '상태를 바꾸지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    });
    return false;
  };

  const handleMove = async (feedback: AdminFeedbackItem, next: FeedbackStatus, text: string) => {
    if (!(await processUpdate(feedback.id, next))) return;
    setNotice({
      text,
      onUndo: async () => {
        if (await processUpdate(feedback.id, feedback.status)) setNotice({ text: '되돌렸어요.' });
      },
    });
  };

  const shown = feedbacks?.filter((feedback) => feedback.status === status);

  return (
    <Card>
      <CardHeader>
        <CardTitle>받은 의견</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="받은 의견을" isLoaded={!!feedbacks} isFailed={isFailed} onRetry={processLoad} />
        {feedbacks && shown && (
          <>
            <fieldset className="grid grid-cols-3 gap-1">
              <legend className="sr-only">볼 의견</legend>
              {STATUSES.map(({ value, label }) => (
                <label key={value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name="feedback-status"
                    className="sr-only"
                    checked={status === value}
                    onChange={() => setStatus(value)}
                  />
                  {label} {feedbacks.filter((feedback) => feedback.status === value).length}
                </label>
              ))}
            </fieldset>
            {shown.length === 0 ? (
              <p className="py-2 text-muted-foreground">{STATUSES.find(({ value }) => value === status)!.empty}</p>
            ) : (
              <ul className={`${LIST_CLASS} -mb-4`}>
                {shown.map((feedback) => {
                  const { label, color } = processType(feedback.type);
                  return (
                    <li key={feedback.id} className="grid gap-2 p-4">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className={`shrink-0 font-semibold ${color}`}>{label}</span>
                        <span className="min-w-0 text-right wrap-anywhere text-muted-foreground">
                          {feedback.user.nickname}, {processTimeText(feedback.createdAt)}
                        </span>
                      </div>
                      <p className="wrap-anywhere whitespace-pre-line">{feedback.content}</p>
                      {feedback.device && <p className="text-sm text-muted-foreground">{feedback.device}</p>}
                      <div className="mt-1 grid auto-cols-fr grid-flow-col gap-2">
                        {ACTIONS.filter((action) => action.status !== feedback.status).map((action) => (
                          <Button
                            key={action.status}
                            type="button"
                            variant="outline"
                            disabled={isSending}
                            onClick={() => handleMove(feedback, action.status, action.notice)}
                          >
                            {action.label}
                          </Button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </Card>
  );
};
