import { type MouseEvent, useState } from 'react';
import { processLongDate, processValueText } from '@/goals/goal';
import { type BodyPoint, processRecentChange } from './body';

type Props = {
  label: string;
  unit: string;
  points: BodyPoint[];
  target?: number | null;
  /** 그래프의 높이 */
  className?: string;
};

// 점이 많으면 서로 붙어 선이 보이지 않으므로 고른 점만 그린다
const MAX_DOT_COUNT = 20;
/** 작은 차이가 큰 변화처럼 보이지 않게, 위아래를 적어도 이만큼 벌린다 */
const MIN_RANGE = 1;

const processTime = (date: string) => new Date(date).getTime();

/** 올해가 아니면 연도도 쓴다 */
const processShortDate = (date: string, last: string) =>
  date.slice(0, 4) === last.slice(0, 4) ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일` : processLongDate(date);

/** 변화 그래프. 견주는 기간은 색을 깔아 보여 준다 */
export const BodyChart = ({ label, unit, points, target = null, className = 'h-28' }: Props) => {
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  if (points.length < 2) return <p className="text-sm text-muted-foreground">한 번 더 재면 그래프가 보여요.</p>;

  const first = points[0];
  const last = points[points.length - 1];
  const picked = points.find(({ date }) => date === pickedDate);
  const shown = picked ?? last;
  const recent = processRecentChange(points);
  const recentPoints = recent ? points.filter(({ date }) => date >= recent.date) : points;

  const start = processTime(first.date);
  const end = processTime(last.date);
  const values = [...points.map(({ value }) => value), ...(target === null ? [] : [target])];
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const range = Math.max(MIN_RANGE, Math.max(...values) - Math.min(...values));
  const processLeft = (date: string) => ((processTime(date) - start) / (end - start)) * 100;
  const processTop = (value: number) => 50 - ((value - middle) / range) * 100;
  const processLine = (items: BodyPoint[]) => items.map(({ date, value }) => `${processLeft(date)},${processTop(value)}`).join(' ');
  const recentLeft = processLeft(recentPoints[0].date);
  const captionLeft = picked ? processLeft(picked.date) : (recentLeft + 100) / 2;

  const handlePoint = ({ clientX, currentTarget }: MouseEvent) => {
    const { left, width } = currentTarget.parentElement!.getBoundingClientRect();
    const time = start + ((clientX - left) / width) * (end - start);
    const processGap = ({ date }: BodyPoint) => Math.abs(processTime(date) - time);
    setPickedDate(points.reduce((nearest, point) => (processGap(point) < processGap(nearest) ? point : nearest)).date);
  };

  return (
    <div className="grid grid-cols-[auto_1fr_auto] text-xs text-muted-foreground tabular-nums">
      {[first, last].map(({ date, value }) => (
        <span
          key={date}
          aria-hidden="true"
          // 보이지 않는 글자로 칸의 너비를 잡고, 보이는 글자는 점의 높이에 둔다
          className={`relative row-start-1 my-7 text-sm ${date === last.date ? 'col-start-3 font-semibold text-foreground' : 'col-start-1'}`}
        >
          <span className="invisible px-2">{processValueText(value, null)}</span>
          <span className="absolute inset-x-0 -translate-y-1/2 text-center" style={{ top: `${processTop(value)}%` }}>
            {processValueText(value, null)}
          </span>
        </span>
      ))}
      <div
        className={`draw-in relative col-start-2 row-start-1 my-7 rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-8 has-focus-visible:outline-ring ${className}`}
      >
        {recent && (
          <div aria-hidden="true" className="absolute -top-7 right-0 -bottom-2 bg-accent" style={{ left: `${recentLeft}%` }} />
        )}
        {(picked || recent) && (
          <span
            aria-hidden="true"
            className="absolute -top-6 font-semibold whitespace-nowrap text-foreground motion-safe:transition-[left,transform]"
            // 양 끝에서도 그래프 밖으로 나가지 않는다
            style={{ left: `${captionLeft}%`, transform: `translateX(-${captionLeft}%)` }}
          >
            {picked ? `${processShortDate(picked.date, last.date)} ${processValueText(picked.value, unit)}` : `최근 ${recent!.weeks}주`}
          </span>
        )}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {target !== null && (
            <line
              x1="0"
              x2="100"
              y1={processTop(target)}
              y2={processTop(target)}
              vectorEffect="non-scaling-stroke"
              strokeDasharray="4 4"
              className="stroke-muted-foreground"
            />
          )}
          {picked && (
            <line
              x1="0"
              x2="0"
              y1="0"
              y2="100"
              vectorEffect="non-scaling-stroke"
              className="stroke-muted-foreground motion-safe:transition-transform"
              style={{ transform: `translateX(${processLeft(picked.date)}px)` }}
            />
          )}
          {[
            { name: 'all', items: points, style: 'stroke-muted-foreground', width: 2 },
            { name: 'recent', items: recentPoints, style: 'stroke-primary', width: 3 },
          ].map(({ name, items, style, width }) => (
            <polyline
              key={name}
              points={processLine(items)}
              fill="none"
              strokeWidth={width}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={style}
            />
          ))}
        </svg>
        {target !== null && (
          <span
            aria-hidden="true"
            className={`absolute left-0 whitespace-nowrap ${processTop(target) > 50 ? '-translate-y-[calc(100%+2px)]' : 'translate-y-0.5'}`}
            style={{ top: `${processTop(target)}%` }}
          >
            목표 {processValueText(target, unit)}
          </span>
        )}
        {/* 그림은 칸에 맞춰 늘어나므로, 점은 찌그러지지 않게 따로 얹는다 */}
        {(points.length > MAX_DOT_COUNT ? [shown] : points).map(({ date, value }, index) => (
          <span
            // 고른 점 하나만 그릴 때는 새로 고른 자리로 옮겨 간다
            key={index}
            aria-hidden="true"
            className={`absolute -translate-1/2 rounded-full motion-safe:transition-[left,top,width,height] ring-2 ring-card ${date >= recentPoints[0].date ? 'bg-primary' : 'bg-muted-foreground'} ${date === shown.date ? 'size-2.5' : 'size-1.5'}`}
            style={{ left: `${processLeft(date)}%`, top: `${processTop(value)}%` }}
          />
        ))}
        {/* 보이지 않는 막대로 키보드와 화면 읽기 프로그램에서도 날짜를 옮겨 가며 값을 본다 */}
        <input
          type="range"
          aria-label={`${label} 그래프`}
          aria-valuetext={`${processLongDate(shown.date)}, ${processValueText(shown.value, unit)}`}
          min={0}
          max={points.length - 1}
          value={points.indexOf(shown)}
          onChange={(event) => setPickedDate(points[Number(event.target.value)].date)}
          className="sr-only"
        />
        <div className="absolute -inset-3 cursor-pointer" onClick={handlePoint} />
      </div>
      <div aria-hidden="true" className="col-span-3 col-start-1 row-start-2 -mt-4 flex justify-between gap-2">
        <span>{processShortDate(first.date, last.date)}</span>
        <span>{processShortDate(last.date, last.date)}</span>
      </div>
      {/* 양 끝의 날짜와 겹치지 않을 때만 */}
      {recent && recentLeft > 30 && recentLeft < 65 && (
        <div aria-hidden="true" className="relative col-start-2 row-start-2 -mt-4">
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${recentLeft}%` }}>
            {processShortDate(recent.date, last.date)}
          </span>
        </div>
      )}
    </div>
  );
};
