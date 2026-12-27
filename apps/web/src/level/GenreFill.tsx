import { useEffect, useState } from 'react';
import { type Book, processBookRequest } from '@/books/book';
import { Button } from '@/components/ui/button';

type Props = { onFilled: () => void };

/** 장르가 비어 있는 책을 YES24의 분류로 채운다. 채울 책이 없으면 보이지 않는다 */
export const GenreFill = ({ onFilled }: Props) => {
  const [books, setBooks] = useState<Book[]>([]);
  /** 지금까지 찾아본 책의 수. 찾는 중이 아니면 null */
  const [triedCount, setTriedCount] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    // 덧붙이는 기능이라 불러오지 못하면 버튼을 보이지 않는 것으로 충분하다
    void processBookRequest('GET').then(async (response) => {
      if (response?.ok) setBooks(((await response.json()) as Book[]).filter(({ genre, isbn13 }) => !genre && isbn13));
    });
  }, []);

  const handleFill = async () => {
    setMessage('');
    let filledCount = 0;
    // YES24에 한꺼번에 몰리지 않게 한 권씩 찾는다
    for (const [index, { id }] of books.entries()) {
      setTriedCount(index);
      const response = await processBookRequest('POST', `/${id}/genre`);
      // 다른 기기에서 지운 책은 건너뛴다
      if (response?.status === 404) continue;
      if (!response?.ok) {
        setBooks(books.slice(index));
        setTriedCount(null);
        setMessage(
          `${filledCount ? `${filledCount}권을 채우고 멈췄어요.` : '장르를 찾지 못했어요.'} 잠시 뒤에 다시 눌러 주세요.`,
        );
        if (filledCount) onFilled();
        return;
      }
      if (((await response.json()) as { genre: string | null }).genre) filledCount++;
    }
    const leftCount = books.length - filledCount;
    setBooks([]);
    setTriedCount(null);
    setMessage(
      [
        filledCount && `${filledCount}권의 장르를 채웠어요.`,
        leftCount && `${leftCount}권은 YES24에 맞는 장르가 없어 비워 두었어요. 책 수정에서 골라 주세요.`,
      ]
        .filter(Boolean)
        .join(' '),
    );
    if (filledCount) onFilled();
  };

  return (
    <div className="grid justify-items-start gap-2 empty:hidden">
      {books.length > 0 && (
        <Button type="button" variant="outline" disabled={triedCount !== null} onClick={handleFill}>
          {triedCount === null ? `장르가 빈 책 ${books.length}권 채우기` : `찾는 중 ${triedCount + 1}/${books.length}`}
        </Button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
};
