import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { PageTabs } from '@/components/PageTabs';
import { Button } from '@/components/ui/button';

const PAGES = [
  { to: '/studies', label: '공부' },
  { to: '/studies/logs', label: '기록' },
] as const;

type Props = {
  current: (typeof PAGES)[number]['to'];
  /** 예정 목록을 보고 있는지. 추가할 때 ‘예정’으로 시작한다 */
  isPlanned?: boolean;
};

export const StudiesHeader = ({ current, isPlanned }: Props) => (
  <>
    <div>
      <Link to="/goals" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
        <ChevronLeft aria-hidden="true" />
        목표
      </Link>
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="text-3xl">공부</h1>
        <Button asChild>
          <Link to={`/studies/add${isPlanned ? '?status=PLANNED' : ''}`} onClick={() => scrollTo(0, 0)}>
            공부 추가
          </Link>
        </Button>
      </div>
    </div>
    <PageTabs label="공부" pages={PAGES} current={current} />
  </>
);
