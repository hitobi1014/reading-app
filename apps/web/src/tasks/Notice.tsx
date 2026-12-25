import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export type NoticeContent = { text: string; onUndo?: () => void };

type Props = { notice: NoticeContent | null; onClose: () => void };

export const Notice = ({ notice, onClose }: Props) => {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div role="status" className="fixed inset-x-4 bottom-20 z-20 mx-auto max-w-md md:bottom-6">
      {notice && (
        <div className="flex min-h-14 items-center justify-between gap-3 rounded-md bg-foreground py-1 pr-1 pl-4 text-background">
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{notice.text}</span>
          {notice.onUndo && (
            <Button
              type="button"
              variant="ghost"
              className="font-semibold underline underline-offset-4 hover:bg-background/15 hover:text-background dark:hover:bg-background/15"
              onClick={notice.onUndo}
            >
              되돌리기
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
