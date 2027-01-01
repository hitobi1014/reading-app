import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { PageGuide } from '@/guide/PageGuide';
import { handleTabClick, TabMark } from '@/components/TabMark';
import { Button } from '@/components/ui/button';
import { useShortcuts } from '@/shortcuts/useShortcuts';
import { PlanFindBox } from './PlanFindBox';
import { processKeepClick } from './useSlide';

type Props = {
  /** 한 번에 넘길 단위. '주', '달', '해', '기간' */
  unit: string;
  /** 지금 보는 기간 */
  text: ReactNode;
  isCurrent: boolean;
  onMove: (step: -1 | 0 | 1) => void;
  /** 기간의 오른쪽에 둘 것 */
  children?: ReactNode;
};

const PERIODS = [
  { to: '/plan', label: '주간' },
  { to: '/plan/month', label: '월간' },
  { to: '/plan/year', label: '연간' },
  { to: '/plan/calendar', label: '캘린더' },
  { to: '/plan/timeline', label: '타임라인' },
];

/** onMove의 0은 지금이 든 주나 달, 해로 돌아가는 것이다 */
export const PlanHeader = ({ unit, text, isCurrent, onMove, children }: Props) => {
  const handleMove = (step: -1 | 0 | 1, isClicked: boolean) => {
    processKeepClick(isClicked);
    onMove(step);
  };

  useShortcuts({
    ArrowLeft: () => handleMove(-1, false),
    ArrowRight: () => handleMove(1, false),
    KeyT: () => handleMove(0, false),
  });

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-h-12 items-center gap-1">
          <h1 className="text-3xl">플랜</h1>
          <PageGuide page="플랜" />
        </div>
        <Link
          to="/plan/find"
          aria-label="플랜에서 찾기"
          onClick={() => scrollTo(0, 0)}
          className="-mr-3 ml-auto grid size-12 place-items-center rounded-md outline-ring hover:bg-accent focus-visible:outline-3 sm:order-last xl:hidden"
        >
          <Search aria-hidden="true" />
        </Link>
        <nav aria-label="플랜 보기" onClick={handleTabClick} className="flex gap-1 max-sm:w-full">
          {PERIODS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              replace
              className="relative isolate grid h-12 place-items-center rounded-md px-2.5 sm:px-4 outline-ring hover:bg-accent focus-visible:outline-3 aria-[current=page]:font-semibold aria-[current=page]:text-primary-foreground"
            >
              {({ isActive }) => (
                <>
                  {isActive && <TabMark className="inset-y-0 rounded-md" />}
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <PlanFindBox />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="-ml-3 flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-12"
            aria-label={`이전 ${unit}`}
            onClick={() => handleMove(-1, true)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <strong aria-live="polite" className="tabular-nums">
            {text}
          </strong>
          <Button type="button" variant="ghost" size="icon" className="size-12" aria-label={`다음 ${unit}`} onClick={() => handleMove(1, true)}>
            <ChevronRight aria-hidden="true" />
          </Button>
          {!isCurrent && (
            <Button type="button" variant="ghost" className="text-primary max-sm:px-2.5" onClick={() => handleMove(0, true)}>
              {{ 해: '올해', 기간: '오늘로' }[unit] ?? `이번 ${unit}`}
            </Button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
};
