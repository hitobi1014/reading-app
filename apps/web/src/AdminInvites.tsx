import { useEffect, useState } from 'react';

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

export const AdminInvites = ({ onMessage }: { onMessage: (message: string) => void }) => {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [isSending, setIsSending] = useState(false);

  const processLoad = async () => {
    const response = await fetch('/api/admin/invites').catch(() => null);
    if (response?.ok) setInvites(await response.json());
    else onMessage('초대 코드를 불러오지 못했어요. 새로고침해 주세요.');
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleCreate = async () => {
    setIsSending(true);
    const response = await fetch('/api/admin/invites', { method: 'POST' }).catch(() => null);
    onMessage(response?.ok ? '초대 코드를 만들었어요.' : '초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    if (response?.ok) await processLoad();
    setIsSending(false);
  };

  const handleCopy = async (code: string) => {
    const isCopied = await navigator.clipboard.writeText(processCodeText(code)).then(() => true, () => false);
    onMessage(isCopied ? '코드를 복사했어요.' : '복사하지 못했어요. 코드를 직접 선택해 복사해 주세요.');
  };

  const handleRevoke = async (id: string) => {
    setIsSending(true);
    const response = await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' }).catch(() => null);
    if (response?.ok) onMessage('초대 코드를 취소했어요.');
    else if (response?.status === 409) onMessage('이미 사용했거나 취소한 코드예요.');
    else onMessage('초대 코드를 취소하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    if (response) await processLoad();
    setIsSending(false);
  };

  return (
    <section>
      <h2>초대 코드</h2>
      <p>코드 하나로 한 사람만 가입할 수 있고, 7일 동안 쓸 수 있어요.</p>
      <button type="button" onClick={handleCreate} disabled={isSending}>
        초대 코드 만들기
      </button>
      {invites?.length === 0 && <p>아직 만든 코드가 없어요.</p>}
      <ul>
        {invites?.map((invite) => {
          const status = processStatus(invite);
          return (
            <li key={invite.id}>
              <strong>{processCodeText(invite.code)}</strong>
              <span>{status ?? `${dateFormat.format(new Date(invite.expiresAt))}까지`}</span>
              {!status && (
                <div>
                  <button type="button" onClick={() => handleCopy(invite.code)}>
                    복사
                  </button>
                  <button type="button" onClick={() => handleRevoke(invite.id)} disabled={isSending}>
                    코드 취소
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
