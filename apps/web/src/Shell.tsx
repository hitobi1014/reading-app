import type { ReactNode } from 'react';
import { CalendarCheck, Flag, LayoutGrid, Library, UserRound } from 'lucide-react';
import { NavLink } from 'react-router';

const TABS = [
  { to: '/', label: '오늘', Icon: CalendarCheck },
  { to: '/plan', label: '플랜', Icon: LayoutGrid },
  { to: '/goals', label: '목표', Icon: Flag },
  { to: '/library', label: '서재', Icon: Library },
  { to: '/me', label: '나', Icon: UserRound },
];

export const Shell = ({ children }: { children: ReactNode }) => (
  <div className="md:flex">
    <nav
      aria-label="주 메뉴"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-card px-2 py-1.5 md:sticky md:inset-x-auto md:top-0 md:flex md:h-dvh md:w-52 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:px-3 md:py-6"
    >
      <p className="hidden px-3 pb-5 font-title text-2xl font-bold md:block">심야 책방</p>
      {TABS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          // 긴 화면을 내려 보다가 탭을 옮기면 새 화면도 내려간 채로 열리는 것을 막는다
          onClick={() => scrollTo(0, 0)}
          className="flex min-h-13 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold text-muted-foreground aria-[current=page]:text-primary md:min-h-12 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base md:hover:bg-accent md:aria-[current=page]:bg-accent"
        >
          <Icon aria-hidden="true" className="size-6" />
          {label}
        </NavLink>
      ))}
    </nav>
    {/* 맨 아래 줄까지 내리면 잠깐 뜨는 알림에 가리지 않을 만큼 비워 둔다 */}
    <main className="min-w-0 flex-1 pb-32 md:pb-16">{children}</main>
  </div>
);
