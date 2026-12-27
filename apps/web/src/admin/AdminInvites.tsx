import { type FormEvent, useEffect, useState } from 'react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type Invite = {
  id: string;
  code: string;
  memo: string | null;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  usedByUser: { nickname: string } | null;
};

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const processCodeText = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-');

const processTimeLeft = (expiresAt: string, now: number) => {
  const minutes = Math.floor((Date.parse(expiresAt) - now) / 60_000);
  if (minutes < 1) return '1분 미만 남음';
  return minutes < 60 ? `${minutes}분 남음` : `${Math.floor(minutes / 60)}시간 ${minutes % 60}분 남음`;
};

const processStatus = ({ usedAt, revokedAt, expiresAt, usedByUser }: Invite, now: number) => {
  if (usedAt) return usedByUser ? `${usedByUser.nickname} 님이 사용했어요` : '사용했어요';
  if (revokedAt) return '취소했어요';
  if (Date.parse(expiresAt) <= now) return '기간이 지났어요';
  return null;
};

export const AdminInvites = () => {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [memo, setMemo] = useState('');
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/admin/invites').catch(() => null);
    if (response?.ok) {
      setInvites(await response.json());
      setNow(Date.now());
    } else {
      setMessage('초대 목록을 불러오지 못했어요. 새로고침해 주세요.');
    }
  };

  useEffect(() => {
    void processLoad();
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await fetch('/api/admin/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memo }),
    }).catch(() => null);
    setMessage(
      response?.ok ? '초대를 만들었어요. 링크를 복사해 보내 주세요.' : '초대를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    );
    if (response?.ok) {
      setMemo('');
      await processLoad();
    }
    setIsSending(false);
  };

  const handleCopy = async (text: string, copiedMessage: string) => {
    const isCopied = await navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
    setMessage(isCopied ? copiedMessage : '복사하지 못했어요. 코드를 직접 선택해 복사해 주세요.');
  };

  const handleRevoke = async (id: string) => {
    setIsSending(true);
    const response = await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' }).catch(() => null);
    if (response?.ok) setMessage('초대를 취소했어요.');
    else if (response?.status === 409) setMessage('이미 사용했거나 취소한 초대예요.');
    else setMessage('초대를 취소하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    if (response) await processLoad();
    setIsSending(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>초대하기</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">
          링크를 보내면 상대방은 코드를 입력하지 않고 바로 가입할 수 있어요. 한 사람만, 하루 동안 쓸 수 있어요.
        </p>
        <form onSubmit={handleCreate} className="grid gap-3">
          <label htmlFor="invite-memo">메모 (선택)</label>
          <Input
            id="invite-memo"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            placeholder="초대할 사람 이름"
            maxLength={50}
            autoComplete="off"
          />
          <Button type="submit" disabled={isSending}>
            초대 만들기
          </Button>
        </form>
        <p role="status" className="text-primary empty:hidden">
          {message}
        </p>
        {invites?.length === 0 && <p className="text-muted-foreground">아직 만든 초대가 없어요.</p>}
        {!!invites?.length && (
          <ul className={`${LIST_CLASS} -mb-4`}>
            {invites.map((invite) => {
              const status = processStatus(invite, now);
              return (
                <li key={invite.id} className="grid gap-3 p-4">
                  <div className="grid gap-1">
                    {invite.memo && <span className="font-semibold">{invite.memo}</span>}
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <strong className={status ? 'text-muted-foreground' : 'text-lg'}>{processCodeText(invite.code)}</strong>
                      <span className={status ? 'text-sm text-muted-foreground' : 'text-sm text-primary'}>
                        {status ?? processTimeLeft(invite.expiresAt, now)}
                      </span>
                    </div>
                    <span className="text-sm text-muted-foreground">{dateFormat.format(new Date(invite.createdAt))}에 만듦</span>
                  </div>
                  {!status && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="flex-1 px-3"
                        onClick={() => handleCopy(`${location.origin}/?invite=${invite.code}`, '초대 링크를 복사했어요.')}
                      >
                        링크 복사
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1 px-3"
                        onClick={() => handleCopy(processCodeText(invite.code), '초대 코드를 복사했어요.')}
                      >
                        코드 복사
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="px-3 text-destructive"
                        onClick={() => handleRevoke(invite.id)}
                        disabled={isSending}
                      >
                        취소
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
