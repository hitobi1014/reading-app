import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { useUnreadUpdates } from './updates';

const NOTIFIED_KEY = 'notifiedUpdate';
const SHOWN_TIME = 12_000;

/** 새 기능이 생기면 업데이트한 뒤 한 번만 짧게 알린다. 놓쳐도 메뉴의 점은 읽을 때까지 남는다 */
export const NewUpdateNotice = () => {
  const navigate = useNavigate();
  const [latest] = useUnreadUpdates();
  const [shownId, setShownId] = useState(() => (latest?.id === localStorage.getItem(NOTIFIED_KEY) ? null : latest?.id));

  useEffect(() => {
    if (!shownId) return;
    localStorage.setItem(NOTIFIED_KEY, shownId);
    const timer = setTimeout(() => setShownId(null), SHOWN_TIME);
    return () => clearTimeout(timer);
  }, [shownId]);

  return (
    <div
      role="status"
      className="fixed right-4 bottom-36 left-4 z-20 ml-auto max-w-sm sm:left-auto sm:w-96 md:bottom-6"
    >
      {latest && latest.id === shownId && (
        <div className="rounded-md border bg-card p-4 shadow-lg">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-primary">새 기능이 생겼어요</p>
              <p className="font-semibold wrap-anywhere">{latest.title}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="알림 닫기"
              className="-mt-3 -mr-3 size-12 text-muted-foreground"
              onClick={() => setShownId(null)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <Button
            type="button"
            className="mt-3 w-full"
            onClick={() => {
              scrollTo(0, 0);
              void navigate(`/updates/${latest.id}`);
            }}
          >
            무엇이 바뀌었는지 보기
          </Button>
        </div>
      )}
    </div>
  );
};
