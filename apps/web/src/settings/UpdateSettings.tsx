import { useState } from 'react';
import { ChevronRight, LoaderCircle } from 'lucide-react';
import { Link } from 'react-router';
import { CARD_LINK_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NewDot } from '@/updates/NewDot';
import { APPLY_EVENT, processDownload } from '@/updates/updater';
import { UPDATES, useUnreadUpdates } from '@/updates/updates';

export const UpdateSettings = () => {
  const [isChecking, setIsChecking] = useState(false);
  const [message, setMessage] = useState('');
  const hasUnread = useUnreadUpdates().length > 0;

  const handleCheck = async () => {
    setIsChecking(true);
    setMessage('');
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration) {
        await processDownload(registration);
        if (registration.waiting) dispatchEvent(new Event(APPLY_EVENT));
        else setMessage('지금이 최신 버전이에요.');
      } else {
        setMessage('이 브라우저에서는 새로고침하면 최신 버전이 열려요.');
      }
    } catch (error) {
      console.error(error);
      setMessage('확인하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    }
    setIsChecking(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>업데이트</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold tabular-nums">지금 버전 {UPDATES[0].version}</p>
            <p className="text-sm text-muted-foreground">새 버전이 나오면 저절로 바꿔요.</p>
          </div>
          <Button type="button" variant="outline" disabled={isChecking} onClick={handleCheck}>
            {isChecking && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            {isChecking ? '확인하는 중' : '업데이트 확인'}
          </Button>
        </div>
        <p role="status" className="empty:hidden">
          {message}
        </p>
        <Link to="/updates" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
          <span className="flex items-center gap-2">
            업데이트 소식 보기
            {hasUnread && <NewDot />}
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
};
