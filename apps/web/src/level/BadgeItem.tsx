import type { ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { BadgeIcon } from './BadgeIcon';

type Props = {
  Icon: LucideIcon;
  isEarned: boolean;
  title: string;
  detail: string;
  /** 누르면 펼쳐 보여 줄 내용. 없으면 누를 수 없다 */
  children?: ReactNode;
};

export const BadgeItem = ({ Icon, isEarned, title, detail, children }: Props) => {
  const content = (
    <>
      <BadgeIcon Icon={Icon} isEarned={isEarned} />
      <span className="grid min-w-0 flex-1">
        <span className={isEarned ? 'font-semibold' : 'text-muted-foreground'}>{title}</span>
        <span className="text-sm text-muted-foreground tabular-nums">{detail}</span>
      </span>
    </>
  );
  if (!children) return <li className="flex items-center gap-3 px-4 py-3">{content}</li>;
  return (
    <li>
      <Popover>
        <PopoverTrigger className="group flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3 data-[state=open]:bg-accent/50">
          {content}
          <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-[rotate] group-data-[state=open]:rotate-180" />
        </PopoverTrigger>
        <PopoverContent aria-label={`${title} 배지 이력`} className="w-80 max-w-[calc(100vw-1rem)] p-4">
          {children}
        </PopoverContent>
      </Popover>
    </li>
  );
};
