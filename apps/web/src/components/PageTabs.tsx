import { Link } from 'react-router';
import { handleTabClick, TabMark } from './TabMark';

type Props = {
  label: string;
  pages: readonly { to: string; label: string }[];
  current: string;
};

/** 제목 아래에서 같은 메뉴의 화면을 오가는 줄 */
export const PageTabs = ({ label: name, pages, current }: Props) => (
  <nav aria-label={name} onClick={handleTabClick} className="flex gap-5 border-b">
    {pages.map(({ to, label }) => (
      <Link
        key={to}
        to={to}
        replace
        aria-current={current === to ? 'page' : undefined}
        className="relative isolate -mb-px flex min-h-12 items-center border-b-3 border-transparent px-1 text-lg text-muted-foreground aria-[current]:font-bold aria-[current]:text-foreground"
      >
        {label}
        {current === to && <TabMark className="-bottom-0.75 h-0.75" />}
      </Link>
    ))}
  </nav>
);
