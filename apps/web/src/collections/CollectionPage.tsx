import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { processSortReading } from '@/books/book';
import { BookGrid } from '@/books/BookGrid';
import { useBooks } from '@/books/useBooks';
import { PageLink } from '@/components/PageLink';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { BooksSheet } from './BooksSheet';
import { useCollections } from './collection';
import { CollectionDeleteButton } from './CollectionDeleteButton';
import { NameSheet } from './NameSheet';

export const CollectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { books, isFailed: isBooksFailed, processLoad: processLoadBooks } = useBooks();
  const { collections, isFailed, processLoad } = useCollections();
  /** 열려 있는 창 */
  const [opened, setOpened] = useState<'NAME' | 'BOOKS' | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const collection = collections?.find((item) => item.id === id);
  const picked = processSortReading(books?.filter((book) => collection?.bookIds.includes(book.id)) ?? []);

  const handleSaved = (text: string) => {
    setOpened(null);
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <PageLink to="/library/collections" isBack className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          컬렉션
        </PageLink>
        {collection && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpened('NAME')}>
              이름 바꾸기
            </Button>
            <CollectionDeleteButton
              collection={collection}
              onDeleted={() => navigate('/library/collections', { replace: true })}
            />
          </div>
        )}
      </div>
      <LoadState
        name="컬렉션을"
        isLoaded={!!books && !!collections}
        isFailed={isBooksFailed || isFailed}
        onRetry={() => {
          void processLoadBooks();
          void processLoad();
        }}
      />
      {collections && !collection && <p>삭제했거나 없는 컬렉션이에요. 돌아가 다른 컬렉션을 골라 주세요.</p>}
      {books && collection && (
        <>
          <div className="flex items-center justify-between gap-3">
            <h1 className="min-w-0 text-3xl wrap-anywhere">
              {collection.name}{' '}
              <span className="text-lg font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                {picked.length}권
              </span>
            </h1>
            {books.length > 0 && (
              <Button type="button" onClick={() => setOpened('BOOKS')}>
                책 넣기
              </Button>
            )}
          </div>
          {picked.length > 0 ? (
            <BookGrid books={picked} back={{ to: `/library/collections/${id}`, label: '컬렉션' }} />
          ) : (
            <p className="text-muted-foreground">
              {books.length ? '아직 넣은 책이 없어요. 책 넣기를 눌러 골라 보세요.' : '서재에 책을 추가하면 여기에 넣을 수 있어요.'}
            </p>
          )}
          {opened === 'NAME' && (
            <NameSheet
              collection={collection}
              onClose={() => setOpened(null)}
              onSaved={() => handleSaved('이름을 바꿨어요.')}
            />
          )}
          {opened === 'BOOKS' && (
            <BooksSheet
              collection={collection}
              books={books}
              onClose={() => setOpened(null)}
              onSaved={() => handleSaved('컬렉션의 책을 저장했어요.')}
            />
          )}
        </>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
