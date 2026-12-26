import { useState } from 'react';
import { Check } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { type BookListItem, processBookRequest } from './book';
import { BookCover } from './BookCover';

type Props = {
  year: number;
  /** 그해에 완독한 책 */
  books: BookListItem[];
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onSaved: (text: string) => void;
};

export const BestBookSheet = ({ year, books, onClose, onSaved }: Props) => {
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handlePick = async (id: string | null) => {
    setIsSending(true);
    const response = await processBookRequest('PUT', `/best/${year}`, { id });
    if (response?.ok) return onSaved(id ? `${year}년의 책으로 골랐어요.` : `${year}년의 책을 비웠어요.`);
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined} className="grid-cols-1">
        <SheetTitle>{year}년의 책 고르기</SheetTitle>
        <ul className={LIST_CLASS}>
          {books
            .toSorted((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
            .map((book) => (
              <li key={book.id}>
                <button
                  type="button"
                  disabled={isSending}
                  aria-pressed={book.bestYear === year}
                  onClick={() => handlePick(book.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <BookCover title={book.title} coverUrl={book.coverUrl} className="w-10" />
                  <span className="grid min-w-0 flex-1">
                    <span className="line-clamp-2 font-semibold wrap-anywhere">{book.title}</span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {book.rating ? `${book.rating}점` : '별점 없음'}
                    </span>
                  </span>
                  {book.bestYear === year && <Check aria-hidden="true" className="text-primary" />}
                </button>
              </li>
            ))}
        </ul>
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            닫기
          </Button>
          {books.some(({ bestYear }) => bestYear === year) && (
            <Button type="button" variant="outline" disabled={isSending} onClick={() => handlePick(null)}>
              고른 책 비우기
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
