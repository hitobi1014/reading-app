import { useEffect, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { PAGE_GUIDES } from './pageGuides';

type Props = { page: keyof typeof PAGE_GUIDES };

/** 화면 제목 옆에서 그 화면의 사용 방법을 여는 물음표. 기기에서 처음 들어왔을 때만 말풍선으로 알려 준다 */
export const PageGuide = ({ page }: Props) => {
  const name = `${page} 사용 방법`;
  const storageKey = `isGuideSeen:${page}`;
  const [isHinting, setIsHinting] = useState(() => !localStorage.getItem(storageKey));
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => localStorage.setItem(storageKey, 'true'), []);

  const handleOpen = () => {
    setIsHinting(false);
    setIsOpen(true);
  };

  return (
    <>
      <Popover open={isHinting} onOpenChange={setIsHinting}>
        <PopoverAnchor asChild>
          {/* 아이콘은 작게 보이지만 누르는 자리는 48px이다. 음수 여백으로 제목 줄의 높이와 끝을 지킨다 */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={name}
            onClick={handleOpen}
            className="-my-3 -mr-3 size-12 text-muted-foreground"
          >
            <CircleHelp aria-hidden="true" className="size-5.5" />
          </Button>
        </PopoverAnchor>
        <PopoverContent
          aria-label={name}
          sideOffset={0}
          // 화면을 열자마자 초점을 가져가지 않게 한다
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="w-auto overflow-visible border-0 bg-foreground p-0"
        >
          <button
            type="button"
            onClick={handleOpen}
            className="block min-h-12 rounded-md px-4 text-sm text-background outline-ring focus-visible:outline-3"
          >
            사용 방법 보기
          </button>
          <PopoverPrimitive.Arrow className="fill-foreground" />
        </PopoverContent>
      </Popover>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{name}</DialogTitle>
          <ul className="grid gap-4">
            {PAGE_GUIDES[page].map(({ picture, title, text }) => (
              <li key={title} className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="grid h-23 w-28 shrink-0 content-center gap-1.5 rounded-md bg-accent p-2.5 text-[0.6875rem] leading-tight"
                >
                  {picture}
                </div>
                <div className="min-w-0">
                  <strong className="font-semibold">{title}</strong>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button type="button" onClick={() => setIsOpen(false)}>
            알겠어요
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};
