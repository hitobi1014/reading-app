import { useState } from 'react';
import type { Me } from '@/App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processPushOff } from './push';

type Props = { me: Me; onLogout: () => void };

export const AccountSettings = ({ me, onLogout }: Props) => {
  const [message, setMessage] = useState('');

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
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
      </CardContent>
    </Card>
  );
};
