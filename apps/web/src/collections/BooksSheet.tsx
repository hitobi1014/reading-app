import { type FormEvent, useState } from 'react';
import { BOOK_STATUSES, type BookListItem, processSortReading } from '@/books/book';
import { BookCover } from '@/books/BookCover';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { type Collection, processCollectionRequest } from './collection';

type Props = {
  collection: Collection;
  /** 서재의 모든 책 */
  books: BookListItem[];
  onClose: () => void;
  onSaved: () => void;
};

/** 컬렉션에 넣을 책을 고르는 창 */
export const BooksSheet = ({ collection, books, onClose, onSaved }: Props) => {
  const [ids, setIds] = useState(collection.bookIds);
  const [query, setQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const word = query.replaceAll(' ', '').toLowerCase();
  // 이미 넣은 책을 위에 두되, 체크할 때마다 자리가 바뀌지 않게 창을 열 때의 상태로 정한다
  const shown = processSortReading(books)
    .filter(({ title, author }) => `${title}${author ?? ''}`.replaceAll(' ', '').toLowerCase().includes(word))
    .sort((a, b) => Number(collection.bookIds.includes(b.id)) - Number(collection.bookIds.includes(a.id)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await processCollectionRequest('PUT', `/${collection.id}/books`, { ids });
    if (response?.ok) return onSaved();
    setMessage(
      response?.status === 404
        ? '이미 삭제한 컬렉션이에요. 창을 닫고 새로고침해 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        className="grid-cols-1"
        onOpenAutoFocus={(event) => {
          // 폰의 키보드가 바로 올라와 목록을 가리지 않게 한다
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <SheetTitle>‘{collection.name}’에 넣을 책</SheetTitle>
        <Input
          type="search"
          aria-label="책 제목이나 저자로 찾기"
          placeholder="책 제목이나 저자로 찾기"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
          {shown.length > 0 ? (
            <ul className={`${LIST_CLASS} max-h-[45dvh] overflow-y-auto`}>
              {shown.map((book) => (
                <li key={book.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-2 hover:bg-accent/50">
                    <input
                      type="checkbox"
                      checked={ids.includes(book.id)}
                      onChange={() => setIds(ids.includes(book.id) ? ids.filter((item) => item !== book.id) : [...ids, book.id])}
                      className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                    />
                    <BookCover title={book.title} coverUrl={book.coverUrl} className="w-10" />
                    <span className="grid min-w-0 flex-1">
                      <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere">
                        {book.title}
                        {book.round > 1 && ` ${book.round}회차`}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {BOOK_STATUSES.find(({ value }) => value === book.status)!.label}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">찾은 책이 없어요. 제목을 짧게 줄여 보세요.</p>
          )}
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            {ids.length}권으로 저장
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
