import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { useCollections } from './collection';
import { PickSheet } from './PickSheet';

type Props = { bookId: string; onSaved: (text: string) => void };

/** 책 화면에서 그 책이 든 컬렉션을 보고 고른다 */
export const BookCollections = ({ bookId, onSaved }: Props) => {
  const { collections, isFailed, processLoad } = useCollections();
  const [isPicking, setIsPicking] = useState(false);
  const picked = collections?.filter(({ bookIds }) => bookIds.includes(bookId)) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>컬렉션</CardTitle>
        {collections && (
          <Button type="button" variant="outline" onClick={() => setIsPicking(true)}>
            컬렉션 고르기
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <LoadState name="컬렉션을" isLoaded={!!collections} isFailed={isFailed} onRetry={processLoad} />
        {collections && !picked.length && (
          <p className="text-muted-foreground">인생책, 직무처럼 내 기준으로 묶어 보세요.</p>
        )}
        {picked.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {picked.map(({ id, name }) => (
              <li key={id}>
                <Link
                  to={`/library/collections/${id}`}
                  onClick={() => scrollTo(0, 0)}
                  className="flex min-h-12 items-center rounded-md bg-accent px-3.5 font-medium wrap-anywhere"
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {isPicking && collections && (
        <PickSheet
          bookId={bookId}
          collections={collections}
          onClose={() => setIsPicking(false)}
          onCreated={processLoad}
          onSaved={() => {
            setIsPicking(false);
            onSaved('컬렉션을 저장했어요.');
            void processLoad();
          }}
        />
      )}
    </Card>
  );
};
