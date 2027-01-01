import { ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { type Book, processGenreCounts } from '@/books/book';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GenreBooksSheet } from './GenreBooksSheet';
import { useGrow } from './useGrow';

type Props = { books: Pick<Book, 'genre'>[] };

/** 완독한 책이 장르마다 얼마나 되는지. 누르면 어떤 책인지 보여 준다 */
export const GenreStats = ({ books }: Props) => {
  const counts = processGenreCounts(books);
  // 책을 보고 돌아왔을 때 보던 목록이 다시 열리게 주소에 남긴다
  const [params, setParams] = useSearchParams();
  const picked = counts.find(({ value }) => value === params.get('genre'));
  const list = useGrow<HTMLUListElement>();
  const max = Math.max(...counts.map(({ count }) => count));

  return (
    <Card>
      <CardHeader>
        <CardTitle>장르 비율</CardTitle>
        <span className="text-sm text-muted-foreground tabular-nums">완독한 책 {books.length}권</span>
      </CardHeader>
      <CardContent>
        <ul ref={list} className="-mx-4 -mb-2 tabular-nums">
          {counts.map(({ value, label, count }) => (
            <li key={value}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setParams({ genre: value }, { replace: true })}
                className="flex min-h-12 w-full items-center gap-2 py-2 pr-3 pl-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
              >
                <span className="grid flex-1 gap-1">
                  <span className="flex justify-between gap-3">
                    {label}
                    <span>
                      <strong>{Math.round((count / books.length) * 100)}%</strong>{' '}
                      <span className="text-sm text-muted-foreground">{count}권</span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    data-bar="x"
                    className={`h-3 origin-left rounded-sm ${value === 'NONE' ? 'bg-muted-foreground' : 'bg-primary'}`}
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
        {picked && <GenreBooksSheet genre={picked} onClose={() => setParams({}, { replace: true })} />}
      </CardContent>
    </Card>
  );
};
