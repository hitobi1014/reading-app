import { useEffect } from 'react';
import { processExit } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { NoticeRaccoon } from './NoticeRaccoon';

export type NoticeContent = {
  text: string;
  onUndo?: () => void;
  /** 공부나 프로젝트를 끝내 단추가 함께 기뻐할지 */
  hasRaccoon?: boolean;
};

type Props = { notice: NoticeContent | null; onClose: () => void };

export const Notice = ({ notice, onClose }: Props) => {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div role="status">
      {notice && (
        <div
          ref={processExit}
          data-state="open"
          className="fixed inset-x-4 bottom-20 z-20 mx-auto flex min-h-14 max-w-md items-center justify-between gap-3 rounded-md bg-foreground py-1 pr-1 pl-4 text-background ease-out data-[state=closed]:animate-out data-[state=closed]:duration-140 data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-2 data-[state=open]:animate-in data-[state=open]:duration-200 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-3.5 md:bottom-6"
        >
          {notice.hasRaccoon && <NoticeRaccoon />}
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
