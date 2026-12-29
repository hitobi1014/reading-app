import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { POSITION_UNITS } from '@/books/book';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processLongDate } from '@/goals/goal';
import { processToday } from '@/tasks/task';
import { Grass, GrassLegend } from './Grass';
import type { ReadingDay } from './useStats';

export const YearGrass = ({ days }: { days: ReadingDay[] }) => {
  const [pickedDate, setPickedDate] = useState(processToday());
  const scrollRef = useRef<HTMLDivElement>(null);
  const picked = days.find(({ date }) => date === pickedDate);

  // 폰에서는 1년이 한 화면에 들어가지 않는다. 처음에는 오늘을, 버튼으로 옮기면 고른 날을 보이게 한다
  useEffect(() => {
    const box = scrollRef.current?.getBoundingClientRect();
    const cell = scrollRef.current?.querySelector('[data-picked=true]')?.getBoundingClientRect();
    if (box && cell && (cell.left < box.left || cell.right > box.right)) {
      scrollRef.current?.scrollBy(cell.left - box.left - box.width / 2, 0);
    }
  }, [pickedDate]);

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>1년 동안 읽은 날</CardTitle>
        <span className="text-sm text-muted-foreground tabular-nums">{days.length}일</span>
      </CardHeader>
      <CardContent className="min-w-0 grid-cols-1">
        <div ref={scrollRef} className="overflow-x-auto pb-2">
          <Grass days={days} weekCount={53} pickedDate={pickedDate} onPick={setPickedDate} />
        </div>
        <GrassLegend />
        <div className="flex items-center gap-1">
          <p aria-live="polite" className="flex flex-1 flex-wrap items-baseline gap-x-2 tabular-nums">
            <strong>{processLongDate(pickedDate)}</strong>
            <span className="text-muted-foreground">{picked ? `${picked.pages}쪽` : '읽은 기록이 없어요'}</span>
          </p>
          {[
            { label: '이전에 읽은 날', Icon: ChevronLeft, day: days.findLast(({ date }) => date < pickedDate) },
            { label: '다음에 읽은 날', Icon: ChevronRight, day: days.find(({ date }) => date > pickedDate) },
          ].map(({ label, Icon, day }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              size="icon"
              className="size-12"
              aria-label={label}
              disabled={!day}
              onClick={() => day && setPickedDate(day.date)}
            >
              <Icon aria-hidden="true" />
            </Button>
          ))}
        </div>
        {picked && (
          <ul className={LIST_CLASS}>
            {picked.logs.map(({ id, startValue, endValue, book }) => (
              <li key={id}>
                <Link
                  to={`/library/${book.id}`}
                  state={{ back: { to: '/library/stats', label: '통계' } }}
                  onClick={() => scrollTo(0, 0)}
                  className="flex min-h-12 items-center gap-3 px-4 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <span className="min-w-0 flex-1 truncate">{book.title}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {startValue}~{endValue}
                    {POSITION_UNITS[book.progressUnit]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
