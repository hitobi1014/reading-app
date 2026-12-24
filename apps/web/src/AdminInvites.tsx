import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

type Invite = {
  id: string;
  code: string;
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

const processStatus = ({ usedAt, revokedAt, expiresAt, usedByUser }: Invite) => {
  if (usedAt) return usedByUser ? `${usedByUser.nickname} 님이 사용했어요` : '사용했어요';
  if (revokedAt) return '취소했어요';
  if (Date.parse(expiresAt) <= Date.now()) return '기간이 지났어요';
  return null;
};

export const AdminInvites = () => {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/admin/invites').catch(() => null);
    if (response?.ok) setInvites(await response.json());
    else setMessage('초대 목록을 불러오지 못했어요. 새로고침해 주세요.');
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleCreate = async () => {
    setIsSending(true);
    const response = await fetch('/api/admin/invites', { method: 'POST' }).catch(() => null);
    setMessage(response?.ok ? '초대를 만들었어요. 링크를 복사해 보내 주세요.' : '초대를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    if (response?.ok) await processLoad();
    setIsSending(false);
  };

  const handleCopy = async (text: string, copiedMessage: string) => {
    const isCopied = await navigator.clipboard.writeText(text).then(() => true, () => false);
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
    <section className="grid gap-4">
      <div className="grid gap-2">
        <h2 className="text-2xl">초대하기</h2>
        <p className="text-muted-foreground">
          링크를 보내면 상대방은 코드를 입력하지 않고 바로 가입할 수 있어요. 한 사람만, 7일 동안 쓸 수 있어요.
        </p>
      </div>
      <Button type="button" onClick={handleCreate} disabled={isSending}>
        초대 만들기
      </Button>
      <p role="status" className="text-primary empty:hidden">
        {message}
      </p>
      {invites?.length === 0 && <p className="text-muted-foreground">아직 만든 초대가 없어요.</p>}
      <ul className="divide-y border-y empty:hidden">
        {invites?.map((invite) => {
          const status = processStatus(invite);
          return (
            <li key={invite.id} className="grid gap-3 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <strong className={status ? 'text-muted-foreground' : 'text-lg'}>{processCodeText(invite.code)}</strong>
                <span className="text-sm text-muted-foreground">
                  {status ?? `${dateFormat.format(new Date(invite.expiresAt))}까지`}
                </span>
              </div>
              {!status && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => handleCopy(`${location.origin}/?invite=${invite.code}`, '초대 링크를 복사했어요.')}
                  >
                    링크 복사
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleCopy(processCodeText(invite.code), '초대 코드를 복사했어요.')}
                  >
                    코드 복사
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive"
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
    </section>
  );
};
