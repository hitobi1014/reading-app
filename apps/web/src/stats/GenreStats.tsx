import { type Book, processGenreCounts } from '@/books/book';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = { books: Pick<Book, 'genre'>[] };

/** 완독한 책이 장르마다 얼마나 되는지 */
export const GenreStats = ({ books }: Props) => {
  const counts = processGenreCounts(books);
  const max = Math.max(...counts.map(({ count }) => count));

  return (
    <Card>
      <CardHeader>
        <CardTitle>장르 비율</CardTitle>
        <span className="text-sm text-muted-foreground tabular-nums">완독한 책 {books.length}권</span>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3.5 tabular-nums">
          {counts.map(({ value, label, count }) => (
            <li key={value} className="grid gap-1">
              <span className="flex justify-between gap-3">
                {label}
                <span>
                  <strong>{Math.round((count / books.length) * 100)}%</strong>{' '}
                  <span className="text-sm text-muted-foreground">{count}권</span>
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`h-3 rounded-sm ${value === 'NONE' ? 'bg-muted-foreground' : 'bg-primary'}`}
                style={{ width: `${(count / max) * 100}%` }}
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
