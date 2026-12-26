import { useState } from 'react';
import { Download } from 'lucide-react';
import type { Me } from '@/App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processRequest } from '@/offline';
import { processPushOff } from './push';

type Props = { me: Me; onLogout: () => void };

export const AccountSettings = ({ me, onLogout }: Props) => {
  const [message, setMessage] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    setMessage('');
    const response = await processRequest('GET', '/api/export');
    const file = response?.ok ? await response.blob().catch(() => null) : null;
    setIsExporting(false);
    if (!file) return setMessage('기록을 내려받지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    // 서울 날짜를 2026-12-27 모양으로 쓴다
    link.download = `심야책방-${new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })}.json`;
    link.click();
    // 바로 지우면 파일을 받기 전에 주소가 사라지는 브라우저가 있다
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  };

  const handleLogout = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    if (!response?.ok) return setMessage('로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    // 로그아웃한 기기에 남은 일이 보이지 않게 한다
    await processPushOff().catch(() => null);
    onLogout();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>계정</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{me.nickname}</p>
            <p className="text-sm text-muted-foreground">Google 계정으로 로그인했어요.</p>
          </div>
          <Button type="button" variant="outline" onClick={handleLogout}>
            로그아웃
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <div className="min-w-0">
            <p className="font-semibold">내 기록 내려받기</p>
            <p className="text-sm text-muted-foreground">할 일, 프로젝트, 습관, 책과 메모를 JSON 파일 하나로 저장해요.</p>
          </div>
          <Button type="button" variant="outline" disabled={isExporting} onClick={handleExport}>
            <Download aria-hidden="true" />
            {isExporting ? '받는 중' : '내려받기'}
          </Button>
        </div>
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
      </CardContent>
    </Card>
  );
};
