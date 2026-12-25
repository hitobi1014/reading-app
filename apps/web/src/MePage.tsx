import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AdminInvites } from './AdminInvites';
import type { Me } from './App';
import { BookshopScene } from './BookshopScene';
import { type Theme, ThemeSettings } from './ThemeSettings';

type Props = { me: Me; onThemeChange: (change: Partial<Theme>) => void; onLogout: () => void };

export const MePage = ({ me, onThemeChange, onLogout }: Props) => {
  const [message, setMessage] = useState('');

  const handleLogout = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    if (response?.ok) onLogout();
    else setMessage('로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  };

  return (
    <>
      <BookshopScene />
      <div className="mx-auto grid max-w-2xl gap-10 px-5 py-6">
        <div>
          <h1 className="text-3xl">{me.nickname} 님</h1>
          {me.role === 'ADMIN' && <p className="text-muted-foreground">관리자로 로그인했어요.</p>}
        </div>
        <ThemeSettings theme={me} onChange={onThemeChange} />
        {me.role === 'ADMIN' && <AdminInvites />}
        <div className="grid gap-2">
          <Button type="button" variant="outline" onClick={handleLogout}>
            로그아웃
          </Button>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
        </div>
      </div>
    </>
  );
};
