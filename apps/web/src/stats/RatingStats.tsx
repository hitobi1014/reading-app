import type { Book } from '@/books/book';
import { Moons } from '@/books/Moons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useGrow } from './useGrow';

type Props = { books: Pick<Book, 'rating'>[] };

/** 완독한 책에 준 별점의 평균과 분포 */
export const RatingStats = ({ books }: Props) => {
  const ratings = books.flatMap(({ rating }) => rating ?? []);
  const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  const rows = [5, 4, 3, 2, 1].map((score) => ({
    label: score === 5 ? '5점' : `${score}점대`,
    count: ratings.filter((rating) => Math.floor(rating) === score).length,
  }));
  const list = useGrow<HTMLUListElement>();
  const max = Math.max(...rows.map(({ count }) => count));

  return (
    <Card>
      <CardHeader>
        <CardTitle>평균 별점</CardTitle>
        {ratings.length > 0 && (
          <span className="text-sm text-muted-foreground tabular-nums">별점을 준 책 {ratings.length}권</span>
        )}
      </CardHeader>
      <CardContent>
        {ratings.length === 0 ? (
          <p className="text-muted-foreground">완독한 책에 별점을 주면 평균을 볼 수 있어요.</p>
        ) : (
          <>
            <p className="flex items-center gap-3">
              <strong className="text-3xl tabular-nums">{average.toFixed(1)}점</strong>
              <span className="w-32">
                <Moons rating={Math.round(average * 2) / 2} />
              </span>
            </p>
            <ul ref={list} className="grid gap-2.5 tabular-nums">
              {rows.map(({ label, count }) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="w-12 shrink-0">{label}</span>
                  <span aria-hidden="true" className="h-3 flex-1">
                    <span data-bar="x" className="block h-full origin-left rounded-sm bg-primary" style={{ width: `${(count / max) * 100}%` }} />
                  </span>
                  <span className="w-11 shrink-0 text-right">{count}권</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
};
