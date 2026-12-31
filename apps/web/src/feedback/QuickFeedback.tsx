import { type RefObject, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { RaccoonFace } from '@/Raccoon';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { EMPTY_DRAFT } from './feedback';
import { useIsFeedbackButtonShown } from './feedbackButton';
import { FeedbackForm, SENT_TEXT } from './FeedbackForm';
import { processPageName } from './pageName';

/** 손가락이 조금 떨린 것은 넘기고, 이만큼 움직여야 버튼을 숨기거나 보인다 */
const SCROLL_DISTANCE = 12;

/** 화면을 내려 보는 중인지. 살짝 올리면 바로 false가 된다 */
const useIsScrollingDown = () => {
  const [isDown, setIsDown] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      // 아이폰은 맨 위에서 더 당기면 음수가 된다
      const top = Math.max(0, scrollY);
      if (top > 0 && Math.abs(top - last.current) < SCROLL_DISTANCE) return;
      setIsDown(top > last.current);
      last.current = top;
    };
    addEventListener('scroll', handleScroll, { passive: true });
    return () => removeEventListener('scroll', handleScroll);
  }, []);

  return isDown;
};

type Props = {
  /** PC의 왼쪽 메뉴에 있는 버튼. 이 옆에 창을 연다 */
  menu: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/** 보던 화면을 떠나지 않고 의견을 보낸다. 폰은 떠 있는 버튼과 바텀시트, PC는 왼쪽 메뉴와 그 옆의 창 */
export const QuickFeedback = ({ menu, isOpen, onOpenChange }: Props) => {
  const { pathname } = useLocation();
  const isShown = useIsFeedbackButtonShown();
  const isScrollingDown = useIsScrollingDown();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  // 의견 보내기 화면에는 쓰는 칸이 이미 있다
  if (pathname === '/feedback') return null;

  const handleClose = () => onOpenChange(false);

  // 창을 열면 바로 쓸 수 있게 한다
  const handleOpenFocus = (event: Event) => {
    event.preventDefault();
    document.getElementById('feedback-content')!.focus();
  };

  const closeButton = (
    <Button type="button" variant="ghost" size="icon" aria-label="닫기" className="-my-2 -mr-3 size-12" onClick={handleClose}>
      <X aria-hidden="true" />
    </Button>
  );
  const form = (
    <FeedbackForm
      page={processPageName(pathname)}
      draft={draft}
      onChange={setDraft}
      onSent={() => {
        setDraft(EMPTY_DRAFT);
        handleClose();
        setNotice({ text: SENT_TEXT });
      }}
    />
  );

  return (
    <>
      {isShown && (
        <button
          type="button"
          aria-label="의견 보내기"
          aria-haspopup="dialog"
          onClick={() => onOpenChange(true)}
          className={`fixed right-4 bottom-20 z-10 grid size-12 content-center justify-items-center rounded-md border border-primary bg-card text-xs leading-none font-semibold text-primary shadow-md outline-ring transition-[opacity,visibility] focus-visible:outline-3 motion-reduce:transition-none md:hidden ${isScrollingDown ? 'invisible opacity-0' : ''}`}
        >
          <RaccoonFace className="w-8" />
          의견
        </button>
      )}
      {matchMedia('(min-width: 48rem)').matches ? (
        <Popover open={isOpen} onOpenChange={onOpenChange}>
          <PopoverAnchor virtualRef={menu as RefObject<HTMLButtonElement>} />
          <PopoverContent
            aria-label="의견 보내기"
            side="right"
            align="end"
            sideOffset={20}
            className="grid w-100 gap-4 p-5"
            onOpenAutoFocus={handleOpenFocus}
            onCloseAutoFocus={() => menu.current?.focus()}
            // 뒤 화면을 눌러 확인하면서 쓸 수 있게, 닫기나 Esc로만 닫는다
            onInteractOutside={(event) => event.preventDefault()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl">의견 보내기</h2>
              {closeButton}
            </div>
            {form}
          </PopoverContent>
        </Popover>
      ) : (
        <Sheet open={isOpen} onOpenChange={onOpenChange}>
          <SheetContent aria-describedby={undefined} onOpenAutoFocus={handleOpenFocus}>
            <div className="flex items-center justify-between">
              <SheetTitle>의견 보내기</SheetTitle>
              {closeButton}
            </div>
            {form}
          </SheetContent>
        </Sheet>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </>
  );
};
