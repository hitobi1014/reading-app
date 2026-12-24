import { useEffect, useState } from 'react';

// 설정이 끝났는지 확인하는 임시 화면. 로그인 화면이 생기면 바뀐다.
const MESSAGE = {
  loading: '서버에 연결하는 중이에요',
  up: '서버와 DB가 모두 연결됐어요',
  dbDown: '서버는 켜졌지만 DB에 연결하지 못했어요. DATABASE_URL과 마이그레이션을 확인하세요.',
  serverDown: '서버에 연결하지 못했어요. 서버가 켜져 있는지 확인하세요.',
};

export function App() {
  const [status, setStatus] = useState<keyof typeof MESSAGE>('loading');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => {
        if (response.ok) setStatus('up');
        else setStatus(response.status === 503 ? 'dbDown' : 'serverDown');
      })
      .catch(() => setStatus('serverDown'));
  }, []);

  return (
    <main>
      <h1>심야 책방</h1>
      <p role="status">{MESSAGE[status]}</p>
    </main>
  );
}
