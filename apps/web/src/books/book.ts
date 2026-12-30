import type { GoalRef } from '@/goals/goal';
import { processPending, processRequest } from '@/offline';

export type Book = {
  id: string;
  title: string;
  author: string | null;
  publisher: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  sourceUrl: string | null;
  /** 기타이거나 고르지 않았으면 null */
  genre: (typeof BOOK_GENRES)[number]['value'] | null;
  format: 'PAPER' | 'EBOOK' | 'AUDIOBOOK' | 'WEB_NOVEL';
  progressUnit: 'PAGE' | 'PERCENT' | 'MINUTE' | 'EPISODE';
  /** 전체 분량. PAGE와 PERCENT는 쪽수, MINUTE는 분, EPISODE는 회차 */
  total: number | null;
  status: 'PLANNED' | 'READING' | 'PAUSED' | 'FINISHED' | 'DROPPED';
  startedOn: string | null;
  finishedOn: string | null;
  /** 몇 번째 읽는지 */
  round: number;
  /** 1~5점, 0.5점 단위 */
  rating: number | null;
  shortReview: string | null;
  longReview: string | null;
  /** 이 책을 올해의 책으로 고른 해 */
  bestYear: number | null;
  /** 읽을 예정에서 정한 순서. 정하지 않았으면 null */
  sortOrder: number | null;
  /** 이 책이 돕는 프로젝트 */
  goal: GoalRef | null;
  /** 가장 멀리 읽은 위치. 기록이 없으면 0 */
  position: number;
};

export type ReadingLog = {
  id: string;
  date: string;
  /** 기록한 시각. 23:54. 모르면 null */
  time: string | null;
  startValue: number;
  endValue: number;
};

export type BookListItem = Book & { lastLogAt: string | null };

export type Note = {
  id: string;
  type: 'QUOTE' | 'THOUGHT';
  content: string;
  /** 책의 기록 단위로 적은 위치. 적지 않았으면 null */
  position: number | null;
  createdAt: string;
};

export type BookDetail = Book & {
  logs: ReadingLog[];
  notes: Note[];
  /** 이 책을 포함한 모든 회차 */
  rounds: Pick<Book, 'id' | 'round' | 'status' | 'finishedOn' | 'rating'>[];
};

export type SearchItem = Pick<
  Book,
  'title' | 'author' | 'publisher' | 'isbn13' | 'coverUrl' | 'sourceUrl' | 'genre' | 'total'
> & {
  publishedOn: string | null;
  /** 이미 서재에 있는 책이면 그 책 */
  bookId: string | null;
};

export const BOOK_STATUSES = [
  { value: 'READING', label: '읽는 중' },
  { value: 'PLANNED', label: '읽을 예정' },
  { value: 'FINISHED', label: '완독' },
  { value: 'PAUSED', label: '잠시 중단' },
  { value: 'DROPPED', label: '그만 읽음' },
] as const;

export const BOOK_FORMATS = [
  { value: 'PAPER', label: '종이책', unit: 'PAGE' },
  { value: 'EBOOK', label: '전자책', unit: 'PERCENT' },
  { value: 'AUDIOBOOK', label: '오디오북', unit: 'MINUTE' },
  { value: 'WEB_NOVEL', label: '웹소설', unit: 'EPISODE' },
] as const;

export const BOOK_GENRES = [
  { value: 'LITERATURE', label: '시, 소설, 에세이' },
  { value: 'HUMANITIES', label: '인문' },
  { value: 'HISTORY', label: '역사' },
  { value: 'SOCIETY', label: '사회, 정치' },
  { value: 'ECONOMY', label: '경제, 경영' },
  { value: 'SCIENCE', label: '과학' },
  { value: 'IT', label: 'IT, 컴퓨터' },
  { value: 'ART', label: '예술' },
  { value: 'SELF_HELP', label: '자기계발' },
  { value: 'COMIC', label: '만화' },
] as const;

/** 장르로 나눠 볼 때의 묶음. 기타이거나 고르지 않은 책은 NONE에 모은다 */
export const GENRE_OPTIONS = [...BOOK_GENRES, { value: 'NONE', label: '장르 없음' }] as const;

export type GenreOption = (typeof GENRE_OPTIONS)[number]['value'];

/** 책이 있는 장르만 많은 순서로. 장르 없음은 맨 뒤에 둔다 */
export const processGenreCounts = (books: Pick<Book, 'genre'>[]) =>
  GENRE_OPTIONS.map((option) => ({
    ...option,
    count: books.filter(({ genre }) => (genre ?? 'NONE') === option.value).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => Number(a.value === 'NONE') - Number(b.value === 'NONE') || b.count - a.count);

export const NOTE_TYPES = [
  { value: 'QUOTE', label: '인용구' },
  { value: 'THOUGHT', label: '내 생각' },
] as const;

/** 전체 분량을 세는 단위 */
export const TOTAL_UNITS = { PAGE: '쪽', PERCENT: '쪽', MINUTE: '분', EPISODE: '화' };

/** 읽은 위치를 적는 단위 */
export const POSITION_UNITS = { ...TOTAL_UNITS, PERCENT: '%' };

/** 끝까지 읽었을 때의 위치. 전체 분량을 모르면 null */
export const processLimit = ({ progressUnit, total }: Book) => (progressUnit === 'PERCENT' ? 100 : total);

export const processPercent = (book: Book) => {
  const limit = processLimit(book);
  return limit && Math.floor((book.position / limit) * 100);
};

/** 위치 칸에 쓸 수 있는 글자인지. 숫자와 소수 두 자리까지만 받는다 */
export const processIsPositionText = (text: string) => /^\d{0,6}(\.\d{0,2})?$/.test(text);

const seoulTimeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' });

/** 지금 시각. 23:54 */
export const processNowTime = () => seoulTimeFormat.format(new Date());

/** 위치를 저장할 수 없는 이유. 괜찮으면 빈 글자 */
export const processPositionError = (book: Book, start: number, end: number) => {
  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  if (limit && end > limit) return `${limit}${unit}까지 쓸 수 있어요.`;
  return end <= start ? `${start}${unit}보다 뒤를 써 주세요.` : '';
};

/** 책과 공부를 정한 순서대로 놓고, 순서를 정하지 않은 것은 추가한 순서대로 뒤에 놓는다 */
export const processSortPlanned = <T extends { sortOrder?: number | null }>(items: T[]) =>
  items.toSorted((a, b) => (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER));

/** 방금 기록한 책이 맨 앞이고, 기록이 없으면 나중에 추가한 책이 앞이다 */
export const processSortReading = (books: BookListItem[]) =>
  books.toReversed().sort((a, b) => (b.lastLogAt ?? '').localeCompare(a.lastLogAt ?? ''));

export const processBookRequest = (method: string, path = '', body?: object) => processRequest(method, `/api/books${path}`, body);

/** 아직 서버에 보내지 못한 독서 기록, 상태, 메모를 책에 더한다 */
export const processPendingBook = <T extends Book & { lastLogAt?: string | null; logs?: ReadingLog[]; notes?: Note[] }>(
  book: T,
): T =>
  processPending().reduce((current, { id, method, url, body, createdAt, error }) => {
    if (error) return current;
    if (method === 'PATCH' && url === `/api/books/${book.id}`) return { ...current, ...body };
    if (method !== 'POST') return current;
    if (url === `/api/books/${book.id}/notes`) {
      return { ...current, notes: current.notes && [{ ...body, id } as Note, ...current.notes] };
    }
    if (url !== `/api/books/${book.id}/logs`) return current;
    const { status, ...log } = body as Omit<ReadingLog, 'id'> & { status?: Book['status'] };
    return {
      ...current,
      status: status ?? current.status,
      finishedOn: status === 'FINISHED' ? log.date : current.finishedOn,
      position: Math.max(current.position, log.endValue),
      lastLogAt: createdAt,
      logs: current.logs && [{ ...log, id }, ...current.logs],
    };
  }, book);
