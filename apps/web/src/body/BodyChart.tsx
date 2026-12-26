import { type PointerEvent, useState } from 'react';
import { processLongDate, processValueText } from '@/goals/goal';

type Point = { date: string; value: number };

type Props = {
  label: string;
  unit: string;
  /** 오래된 날부터. 하나 이상 있어야 한다 */
  points: Point[];
  target?: number | null;
};

// 점이 많으면 서로 붙어 선이 보이지 않으므로 고른 점만 그린다
const MAX_DOT_COUNT = 20;

const processTime = (date: string) => new Date(date).getTime();

export const BodyChart = ({ label, unit, points, target = null }: Props) => {
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const first = points[0];
  const last = points[points.length - 1];
  const picked = points.find(({ date }) => date === pickedDate);
  const shown = picked ?? last;
  const change = Math.round((last.value - first.value) * 100) / 100;

  const start = processTime(first.date);
  const end = processTime(last.date);
  const values = [...points.map(({ value }) => value), ...(target === null ? [] : [target])];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const processLeft = (date: string) => ((processTime(date) - start) / (end - start)) * 100;
  // 값이 모두 같으면 가운데에 긋는다
  const processTop = (value: number) => (max === min ? 50 : ((max - value) / (max - min)) * 100);

  const handlePoint = ({ clientX, currentTarget }: PointerEvent) => {
    const { left, width } = currentTarget.parentElement!.getBoundingClientRect();
    const time = start + ((clientX - left) / width) * (end - start);
    const processGap = ({ date }: Point) => Math.abs(processTime(date) - time);
    setPickedDate(points.reduce((nearest, point) => (processGap(point) < processGap(nearest) ? point : nearest)).date);
  };

  const processChangeText = () => {
    if (change === 0) return '그대로예요';
    return `${processValueText(Math.abs(change), unit === '%' ? '%p' : unit)} ${change > 0 ? '늘었어요' : '줄었어요'}`;
  };

  return (
    <div className="grid content-start gap-3 rounded-md border bg-card p-4">
      <div>
        <h3 className="text-sm text-muted-foreground">{label}</h3>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <strong className="text-lg tabular-nums">{processValueText(shown.value, unit)}</strong>
          <span className="text-sm text-muted-foreground tabular-nums">
            {picked && processLongDate(picked.date)}
            {!picked && points.length > 1 && processChangeText()}
          </span>
        </p>
      </div>
      {points.length > 1 ? (
        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs text-muted-foreground tabular-nums">
          <div aria-hidden="true" className="relative w-9 text-right">
            {(max === min ? [max] : [max, min]).map((value) => (
              <span key={value} className="absolute right-0 -translate-y-1/2" style={{ top: `${processTop(value)}%` }}>
                {processValueText(value, null)}
              </span>
            ))}
          </div>
          <div className="relative mr-1.5 h-28 rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-8 has-focus-visible:outline-ring">
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible">
              {[0, 100].map((top) => (
                <line key={top} x1="0" x2="100" y1={top} y2={top} vectorEffect="non-scaling-stroke" className="stroke-border" />
              ))}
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
                  x1={processLeft(picked.date)}
                  x2={processLeft(picked.date)}
                  y1="0"
                  y2="100"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-muted-foreground"
                />
              )}
              <polyline
                points={points.map(({ date, value }) => `${processLeft(date)},${processTop(value)}`).join(' ')}
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="stroke-primary"
              />
            </svg>
            {target !== null && (
              <span
                aria-hidden="true"
                className={`absolute left-0 ${processTop(target) > 50 ? '-translate-y-full' : ''}`}
                style={{ top: `${processTop(target)}%` }}
              >
                목표 {processValueText(target, unit)}
              </span>
            )}
            {/* 그림은 칸에 맞춰 늘어나므로, 점은 찌그러지지 않게 따로 얹는다 */}
            {(points.length > MAX_DOT_COUNT ? [shown] : points).map(({ date, value }) => (
              <span
                key={date}
                aria-hidden="true"
                className={`absolute -translate-1/2 rounded-full bg-primary ring-2 ring-card ${date === shown.date ? 'size-2.5' : 'size-1.5'}`}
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
            <div
              className="absolute -inset-3 cursor-crosshair touch-pan-y"
              onPointerDown={handlePoint}
              onPointerMove={handlePoint}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setPickedDate(null)}
            />
          </div>
          <div className="col-start-2 flex justify-between gap-2">
            <span>{processLongDate(first.date)}</span>
            <span>{processLongDate(last.date)}</span>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">한 번 더 재면 그래프가 보여요.</p>
      )}
    </div>
  );
};
