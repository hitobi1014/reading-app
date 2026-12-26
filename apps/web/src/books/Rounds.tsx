import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processLongDate } from '@/goals/goal';
import { BOOK_STATUSES, type BookDetail } from './book';

type Props = { book: BookDetail };

/** 같은 책을 읽은 다른 회차로 가는 목록 */
export const Rounds = ({ book: { id, rounds } }: Props) => {
  const location = useLocation();
  return (
    <Card>
      <CardHeader>
        <CardTitle>다른 회차</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className={LIST_CLASS}>
          {rounds
            .filter((item) => item.id !== id)
            .map(({ id: roundId, round, status, finishedOn, rating }) => (
              <li key={roundId}>
                <Link
                  to={`/library/${roundId}`}
                  state={location.state}
                  onClick={() => scrollTo(0, 0)}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <span className="shrink-0 font-semibold">{round}회차</span>
                  <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 text-muted-foreground tabular-nums">
                    <span>
                      {finishedOn && `${processLongDate(finishedOn)} `}
                      {BOOK_STATUSES.find(({ value }) => value === status)!.label}
                    </span>
                    {rating && <span>{rating}점</span>}
                  </span>
                  <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
        </ul>
      </CardContent>
    </Card>
  );
};
