import { useEffect, useState } from 'react';
import { AdminInvites } from './AdminInvites';
import { InviteCodeForm } from './InviteCodeForm';

type Me = { nickname: string; role: 'ADMIN' | 'MEMBER' };

const LOGIN_MESSAGE: Record<string, string> = {
  invite_required: '아직 가입하지 않은 계정이에요. 초대 코드를 먼저 확인해 주세요.',
  invite_unavailable: '이미 사용했거나 취소된 초대 코드예요. 초대한 사람에게 새 코드를 받아 주세요.',
  cancelled: '로그인을 취소했어요.',
  expired: '로그인 시간이 지났어요. 다시 로그인해 주세요.',
  failed: '구글 로그인에 실패했어요. 잠시 뒤 다시 로그인해 주세요.',
};

const CONNECTION_MESSAGE = '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';

export const App = () => {
  const [me, setMe] = useState<Me | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVerified, setIsVerified] = useState(false);
  const [message, setMessage] = useState(
    () => LOGIN_MESSAGE[new URLSearchParams(location.search).get('login') ?? ''] ?? '',
  );

  useEffect(() => {
    // 새로고침했을 때 같은 안내가 다시 나오지 않게 한다
    history.replaceState(null, '', location.pathname);
    fetch('/api/me')
      .then(async (response) => {
        if (response.ok) setMe(await response.json());
        else if (response.status !== 401) setMessage(CONNECTION_MESSAGE);
      })
      .catch(() => setMessage(CONNECTION_MESSAGE))
      .finally(() => setIsLoading(false));
  }, []);

  const handleLogout = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    if (response?.ok) {
      setMe(null);
      setIsVerified(false);
      setMessage('로그아웃했어요.');
    } else {
      setMessage(CONNECTION_MESSAGE);
    }
  };

  return (
    <main>
      <h1>심야 책방</h1>
      {isLoading && <p>불러오는 중이에요</p>}
      {!isLoading && me && (
        <>
          <p>
            {me.nickname} 님, 어서 오세요.
            {me.role === 'ADMIN' && ' 관리자로 로그인했어요.'}
          </p>
          {me.role === 'ADMIN' && <AdminInvites onMessage={setMessage} />}
          <button type="button" onClick={handleLogout}>
            로그아웃
          </button>
        </>
      )}
      {!isLoading && !me && (
        <>
          {isVerified ? (
            <p>초대 코드를 확인했어요. 10분 안에 가입해 주세요.</p>
          ) : (
            <>
              <InviteCodeForm onVerified={() => setIsVerified(true)} onMessage={setMessage} />
              <p>이미 가입했다면 바로 로그인하세요.</p>
            </>
          )}
          <a className="google" href="/api/auth/google">
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            {isVerified ? 'Google로 가입' : 'Google로 로그인'}
          </a>
        </>
      )}
      <p role="status">{message}</p>
    </main>
  );
};
