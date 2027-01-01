import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { processValueText } from '@/goals/goal';
import type { BodyPoint } from './body';
import { Fold } from '@/components/Fold';
import { BodyChart } from './BodyChart';
import { BodyCompare } from './BodyCompare';

type Props = {
  label: string;
  unit: string;
  points: BodyPoint[];
  target: number | null;
  firstName: string;
};

/** 핵심이 아닌 수치는 한 줄로 두고, 누르면 그래프를 펼친다 */
export const BodyMetricRow = ({ label, unit, points, target, firstName }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const last = points[points.length - 1];
  const times = points.map(({ date }) => new Date(date).getTime());
  const values = points.map(({ value }) => value);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const processX = (index: number) => 4 + ((times[index] - times[0]) / (times[times.length - 1] - times[0])) * 56;
  // 작은 차이가 큰 변화처럼 보이지 않게 1보다 좁게 잡지 않는다
  const processY = (value: number) => 16 - ((value - (min + max) / 2) / Math.max(1, max - min)) * 24;

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        className="flex min-h-18 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">{label}</span>
          <strong className="text-lg tabular-nums">{processValueText(last.value, unit)}</strong>
          {target !== null && (
            <span className="block text-sm text-muted-foreground tabular-nums">목표 {processValueText(target, unit)}</span>
          )}
        </span>
        {points.length > 1 && (
          <svg aria-hidden="true" viewBox="0 0 64 32" className="h-8 w-16 shrink-0">
            <polyline
              points={values.map((value, index) => `${processX(index)},${processY(value)}`).join(' ')}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              className="stroke-muted-foreground"
            />
            <circle cx="60" cy={processY(last.value)} r="4" className="fill-primary" />
          </svg>
        )}
        <BodyCompare points={points} unit={unit} firstName={firstName} />
        <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-muted-foreground transition-[rotate] ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      <Fold isOpen={isOpen}>
        <div className="px-4 pb-4">
          <BodyChart label={label} unit={unit} points={points} target={target} />
        </div>
      </Fold>
    </li>
  );
};
