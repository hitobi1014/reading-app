import { useEffect, useState } from 'react';
import { type BookListItem, processBookRequest, processPendingBook } from './book';

/** 서재의 모든 책 */
export const useBooks = () => {
  const [books, setBooks] = useState<BookListItem[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processBookRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setBooks(((await response.json()) as BookListItem[]).map(processPendingBook));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  return { books, setBooks, isFailed, processLoad };
};
