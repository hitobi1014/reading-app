import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NavLink } from 'react-router';
import { PageGuide } from '@/guide/PageGuide';
import { Button } from '@/components/ui/button';
import { useShortcuts } from '@/shortcuts/useShortcuts';

type Props = {
  /** 한 번에 넘길 단위. '주', '달', '해', '기간' */
  unit: string;
  /** 지금 보는 기간 */
  text: string;
  isCurrent: boolean;
  onMove: (step: -1 | 0 | 1) => void;
};

const PERIODS = [
  { to: '/plan', label: '주간' },
  { to: '/plan/month', label: '월간' },
  { to: '/plan/year', label: '연간' },
  { to: '/plan/calendar', label: '캘린더' },
  { to: '/plan/timeline', label: '타임라인' },
];

/** onMove의 0은 지금이 든 주나 달, 해로 돌아가는 것이다 */
export const PlanHeader = ({ unit, text, isCurrent, onMove }: Props) => {
  useShortcuts({ ArrowLeft: () => onMove(-1), ArrowRight: () => onMove(1), KeyT: () => onMove(0) });

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-h-12 items-center gap-1">
          <h1 className="text-3xl">플랜</h1>
          <PageGuide page="플랜" />
        </div>
        <nav aria-label="플랜 보기" className="flex gap-1">
          {PERIODS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              replace
              className="grid h-12 place-items-center rounded-md px-2.5 sm:px-4 outline-ring hover:bg-accent focus-visible:outline-3 aria-[current=page]:bg-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary-foreground"
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="flex items-center max-sm:-ml-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-12"
          aria-label={`이전 ${unit}`}
          onClick={() => onMove(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <strong aria-live="polite" className="tabular-nums">
          {text}
        </strong>
        <Button type="button" variant="ghost" size="icon" className="size-12" aria-label={`다음 ${unit}`} onClick={() => onMove(1)}>
          <ChevronRight aria-hidden="true" />
        </Button>
        {!isCurrent && (
          <Button type="button" variant="ghost" className="text-primary max-sm:px-2.5" onClick={() => onMove(0)}>
            {{ 해: '올해', 기간: '오늘로' }[unit] ?? `이번 ${unit}`}
          </Button>
        )}
      </div>
    </div>
  );
};
