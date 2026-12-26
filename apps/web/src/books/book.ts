export type Book = {
  id: string;
  title: string;
  author: string | null;
  publisher: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  sourceUrl: string | null;
  format: 'PAPER' | 'EBOOK' | 'AUDIOBOOK' | 'WEB_NOVEL';
  progressUnit: 'PAGE' | 'PERCENT' | 'MINUTE' | 'EPISODE';
  /** 전체 분량. PAGE와 PERCENT는 쪽수, MINUTE는 분, EPISODE는 회차 */
  total: number | null;
  status: 'PLANNED' | 'READING' | 'FINISHED' | 'DROPPED';
  startedOn: string | null;
  finishedOn: string | null;
};

export type SearchItem = Pick<Book, 'title' | 'author' | 'publisher' | 'isbn13' | 'coverUrl' | 'sourceUrl' | 'total'> & {
  publishedOn: string | null;
  /** 이미 서재에 있는 책이면 그 책 */
  bookId: string | null;
};

export const BOOK_STATUSES = [
  { value: 'READING', label: '읽는 중' },
  { value: 'PLANNED', label: '읽을 예정' },
  { value: 'FINISHED', label: '완독' },
  { value: 'DROPPED', label: '중단' },
] as const;

export const BOOK_FORMATS = [
  { value: 'PAPER', label: '종이책', unit: 'PAGE' },
  { value: 'EBOOK', label: '전자책', unit: 'PERCENT' },
  { value: 'AUDIOBOOK', label: '오디오북', unit: 'MINUTE' },
  { value: 'WEB_NOVEL', label: '웹소설', unit: 'EPISODE' },
] as const;

/** 전체 분량을 세는 단위 */
export const TOTAL_UNITS = { PAGE: '쪽', PERCENT: '쪽', MINUTE: '분', EPISODE: '화' };

export const processBookRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/books${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
