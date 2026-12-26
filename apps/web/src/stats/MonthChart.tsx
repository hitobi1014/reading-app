import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
  title: string;
  unit: string;
  /** 오래된 달부터. month는 2026-12 */
  items: { month: string; value: number }[];
};

export const MonthChart = ({ title, unit, items }: Props) => {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const shownIndex = pickedIndex ?? items.length - 1;
  const max = Math.max(1, ...items.map(({ value }) => value));
  const total = items.reduce((sum, { value }) => sum + value, 0);

  const processValue = (value: number) => `${value.toLocaleString('ko-KR')}${unit}`;
  const processMonth = (month: string) => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
  const shown = items[shownIndex];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <span className="text-sm text-muted-foreground tabular-nums">12개월 동안 {processValue(total)}</span>
      </CardHeader>
      <CardContent>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <strong className="text-2xl tabular-nums">{processValue(shown.value)}</strong>
          <span className="text-muted-foreground tabular-nums">{processMonth(shown.month)}</span>
        </p>
        <div className="rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
          <div
            aria-hidden="true"
            className="flex"
            onPointerLeave={(event) => event.pointerType === 'mouse' && setPickedIndex(null)}
          >
            {items.map(({ month, value }, index) => (
              <div
                key={month}
                onPointerEnter={() => setPickedIndex(index)}
                onClick={() => setPickedIndex(index)}
                className="grid min-w-0 flex-1 cursor-pointer gap-1"
              >
                <span className="flex h-32 items-end border-b px-[12%]">
                  <span
                    className={`w-full rounded-t-sm bg-primary ${index === shownIndex ? '' : 'opacity-50'}`}
                    style={{ height: `${(value / max) * 100}%` }}
                  />
                </span>
                <span
                  className={`text-center text-xs tabular-nums ${index === shownIndex ? 'font-semibold text-primary' : 'text-muted-foreground'}`}
                >
                  {Number(month.slice(5))}
                </span>
              </div>
            ))}
          </div>
          {/* 보이지 않는 막대로 키보드와 화면 읽기 프로그램에서도 달을 옮겨 가며 값을 본다 */}
          <input
            type="range"
            aria-label={`${title} 그래프`}
            aria-valuetext={`${processMonth(shown.month)}, ${processValue(shown.value)}`}
            min={0}
            max={items.length - 1}
            value={shownIndex}
            onChange={(event) => setPickedIndex(Number(event.target.value))}
            className="sr-only"
          />
        </div>
      </CardContent>
    </Card>
  );
};
