import type { ComponentProps } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

/** 플랜에서 찾을 말을 쓰는 칸. 폰의 찾기 화면과 PC의 플랜 위에서 함께 쓴다 */
export const PlanFindInput = (props: ComponentProps<'input'>) => (
  <div className="relative">
    <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted-foreground" />
    <Input
      type="search"
      aria-label="플랜에서 찾기"
      placeholder="할 일, 기록, 날짜"
      maxLength={100}
      autoComplete="off"
      enterKeyHint="search"
      className="pl-10"
      {...props}
    />
  </div>
);
