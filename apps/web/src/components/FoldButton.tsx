import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = { isOpen: boolean; onToggle: () => void; children: ReactNode };

/** 아래의 목록을 접고 펼치는 줄 */
export const FoldButton = ({ isOpen, onToggle, children }: Props) => (
  <Button
    type="button"
    variant="ghost"
    className="-mx-3 justify-between px-3 text-muted-foreground has-[>svg]:px-3"
    aria-expanded={isOpen}
    onClick={onToggle}
  >
    <span>{children}</span>
    <ChevronDown aria-hidden="true" className={`transition-[rotate] ${isOpen ? 'rotate-180' : ''}`} />
  </Button>
);
