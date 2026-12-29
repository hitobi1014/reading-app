import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageGuide } from '@/guide/PageGuide';

const PAGES = [
  { to: '/library', label: '책' },
  { to: '/library/collections', label: '컬렉션' },
  { to: '/library/stats', label: '통계' },
] as const;

type Props = {
  current: (typeof PAGES)[number]['to'];
  /** 오른쪽 위의 버튼 */
  children?: ReactNode;
};

/** 서재의 제목과, 책, 컬렉션, 통계를 오가는 줄 */
export const LibraryHeader = ({ current, children }: Props) => (
  <>
    <div className="flex min-h-12 items-center justify-between gap-3">
      <div className="flex items-center gap-1">
        <h1 className="text-3xl">서재</h1>
        <PageGuide page="서재" />
      </div>
      {children}
    </div>
    <nav aria-label="서재" className="flex gap-5 border-b">
      {PAGES.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          replace
          aria-current={current === to ? 'page' : undefined}
          className="-mb-px flex min-h-12 items-center border-b-3 border-transparent px-1 text-lg text-muted-foreground aria-[current]:border-primary aria-[current]:font-bold aria-[current]:text-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
  </>
);
