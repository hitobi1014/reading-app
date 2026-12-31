import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { processPlainText } from '@/components/markdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { type Book, type Note, POSITION_UNITS, processBookRequest } from './book';

type ShownNote = Omit<Note, 'id' | 'createdAt'> & { book: Pick<Book, 'id' | 'title' | 'progressUnit'> };

/** 전에 남긴 메모를 하루에 하나씩 다시 보여 준다. 보여 줄 메모가 없으면 자리를 차지하지 않는다 */
export const TodayNote = () => {
  const [note, setNote] = useState<ShownNote | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processBookRequest('GET', '/today-note');
    setIsFailed(!response?.ok);
    if (response?.ok) setNote((await response.json()).note);
  };

  useEffect(() => {
    void processLoad();
  }, []);

  if (!note && !isFailed) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>오늘의 메모</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="메모를" isLoaded={!!note} isFailed={isFailed} onRetry={processLoad} />
        {note && (
          <div className={LIST_CLASS}>
            <Link
              to={`/library/${note.book.id}`}
              state={{ back: { to: '/', label: '홈' } }}
              onClick={() => scrollTo(0, 0)}
              className="grid grid-cols-1 gap-2 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
            >
              <span
                className={`line-clamp-6 wrap-anywhere whitespace-pre-wrap ${note.type === 'QUOTE' ? 'border-l-2 border-primary pl-3' : ''}`}
              >
                {processPlainText(note.content)}
              </span>
              <span className="flex gap-3 text-sm text-muted-foreground tabular-nums">
                <span className="truncate">{note.book.title}</span>
                {note.position !== null && (
                  <span className="shrink-0">
                    {note.position}
                    {POSITION_UNITS[note.book.progressUnit]}
                  </span>
                )}
              </span>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
