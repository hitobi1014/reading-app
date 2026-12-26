import type { ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

type Props = {
  /** 무엇에 대한 도움말인지 */
  name: string;
  children: ReactNode;
};

/** 보기만 해서는 뜻을 알기 어려운 값 옆에 두는 작은 물음표 */
export const HelpButton = ({ name, children }: Props) => (
  <Popover>
    <PopoverTrigger asChild>
      {/* 아이콘은 작게 보이지만 누르는 자리는 48px이다. 음수 여백으로 옆 글자와의 간격과 줄 높이를 지킨다 */}
      <Button type="button" variant="ghost" size="icon" aria-label={`${name} 도움말`} className="-my-3 size-12 text-muted-foreground">
        <CircleHelp aria-hidden="true" className="size-4.5" />
      </Button>
    </PopoverTrigger>
    <PopoverContent aria-label={`${name} 도움말`} className="w-80 max-w-[calc(100vw-1rem)] p-4 text-sm">
      {children}
    </PopoverContent>
  </Popover>
);
