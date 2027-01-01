import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { processReadIds, UPDATES } from './updates';

const NOTIFIED_KEY = 'notifiedUpdate';
const SHOWN_TIME = 12_000;

// 버그 수정은 목록에만 남긴다
const latest = UPDATES.find(({ kind }) => kind !== 'FIX')!;

/** 새 기능이나 개선이 생기면 업데이트한 뒤 한 번만 짧게 알린다 */
export const NewUpdateNotice = () => {
  const navigate = useNavigate();
  const [isShown, setIsShown] = useState(
    () => latest.id !== localStorage.getItem(NOTIFIED_KEY) && !processReadIds().includes(latest.id),
  );

  useEffect(() => {
    if (!isShown) return;
    localStorage.setItem(NOTIFIED_KEY, latest.id);
    const timer = setTimeout(() => setIsShown(false), SHOWN_TIME);
    return () => clearTimeout(timer);
  }, [isShown]);

  return (
    <div
      role="status"
      className="fixed right-4 bottom-36 left-4 z-20 ml-auto max-w-sm sm:left-auto sm:w-96 md:bottom-6"
    >
      {isShown && (
        <div className="rounded-md border bg-card p-4 shadow-lg">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-primary">{latest.kind === 'NEW' ? '새 기능이 생겼어요' : '더 편하게 바뀌었어요'}</p>
              <p className="font-semibold wrap-anywhere">{latest.title}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="알림 닫기"
              className="-mt-3 -mr-3 size-12 text-muted-foreground"
              onClick={() => setIsShown(false)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          <Button
            type="button"
            className="mt-3 w-full"
            onClick={() => {
              setIsShown(false);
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
