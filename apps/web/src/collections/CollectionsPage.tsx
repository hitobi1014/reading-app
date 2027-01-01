import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { processSortReading } from '@/books/book';
import { BookCover } from '@/books/BookCover';
import { LibraryHeader } from '@/books/LibraryHeader';
import { useBooks } from '@/books/useBooks';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { processCreateCollection, useCollections } from './collection';
import { NameSheet } from './NameSheet';

const EXAMPLES = ['인생책', '직무', '다시 읽고 싶은 책', '선물하고 싶은 책'];

const COVER_COUNT = 4;

export const CollectionsPage = () => {
  const navigate = useNavigate();
  const { books, isFailed: isBooksFailed, processLoad: processLoadBooks } = useBooks();
  const { collections, isFailed, processLoad } = useCollections();
  const [isAdding, setIsAdding] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  // 만들면 바로 책을 넣을 수 있게 그 컬렉션으로 간다
  const processOpen = (id: string) => {
    scrollTo(0, 0);
    void navigate(`/library/collections/${id}`);
  };

  const handleExample = async (name: string) => {
    setIsSending(true);
    const created = await processCreateCollection(name);
    if ('id' in created) return processOpen(created.id);
    setMessage(created.error);
    setIsSending(false);
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <LibraryHeader current="/library/collections">
        <Button type="button" onClick={() => setIsAdding(true)}>
          새 컬렉션
        </Button>
      </LibraryHeader>
      <LoadState
        name="컬렉션을"
        isLoaded={!!books && !!collections}
        isFailed={isBooksFailed || isFailed}
        onRetry={() => {
          void processLoadBooks();
          void processLoad();
        }}
      />
      {books && !!collections?.length && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map(({ id, name, bookIds }) => {
            const picked = processSortReading(books.filter((book) => bookIds.includes(book.id)));
            return (
              <li key={id}>
                <PageLink
                  to={`/library/collections/${id}`}
                  className="grid h-full content-start gap-3 rounded-lg border bg-card p-4 hover:bg-accent/50"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <strong className="text-lg wrap-anywhere">{name}</strong>{' '}
                      <span className="whitespace-nowrap text-muted-foreground tabular-nums">{picked.length}권</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                  </span>
                  {picked.length > 0 ? (
                    <span className="grid grid-cols-4 gap-2">
                      {picked.slice(0, COVER_COUNT).map((book) => (
                        <BookCover key={book.id} title={book.title} coverUrl={book.coverUrl} className="w-full" />
                      ))}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">아직 넣은 책이 없어요.</span>
                  )}
                </PageLink>
              </li>
            );
          })}
        </ul>
      )}
      {books && collections?.length === 0 && (
        <div className="grid max-w-2xl gap-4">
          <p>책을 내 기준으로 묶어 두는 곳이에요. 읽을 예정인 책도 넣을 수 있어요.</p>
          <h2 className="text-lg">이런 이름은 어때요?</h2>
          <ul className={LIST_CLASS}>
            {EXAMPLES.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  disabled={isSending}
                  aria-label={`${name} 컬렉션 만들기`}
                  onClick={() => handleExample(name)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <Plus aria-hidden="true" className="size-5 text-primary" />
                  {name}
                </button>
              </li>
            ))}
          </ul>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
        </div>
      )}
      {isAdding && <NameSheet onClose={() => setIsAdding(false)} onSaved={processOpen} />}
    </div>
  );
};
