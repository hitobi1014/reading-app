import type { BookGenre } from '../generated/prisma/client.js';

// https://developers.yes24.com/api-doc/goods-item-list
const SEARCH_TYPES = ['BOOK', 'FOREIGN', 'EBOOK'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const processIsSearchType = (value: unknown): value is SearchType => SEARCH_TYPES.some((type) => type === value);

/** 표지와 상품 페이지는 YES24 주소만 받는다 */
export const processYes24Url = (value: unknown) => {
  if (typeof value !== 'string' || value.length > 500 || !URL.canParse(value)) return null;
  const { protocol, hostname } = new URL(value);
  return protocol === 'https:' && (hostname === 'yes24.com' || hostname.endsWith('.yes24.com')) ? value : null;
};

/** ISBN이면 13자리로 바꾸고, 아니면 null */
export const processIsbn13 = (text: string) => {
  const isbn = text.replace(/[-\s]/g, '').toUpperCase();
  if (/^97[89]\d{10}$/.test(isbn)) return isbn;
  if (!/^\d{9}[\dX]$/.test(isbn)) return null;
  // 10자리의 끝자리는 세는 법이 달라서 13자리의 규칙으로 다시 구한다
  const head = `978${isbn.slice(0, 9)}`;
  const sum = [...head].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return `${head}${(10 - (sum % 10)) % 10}`;
};

/** YES24의 분류(국내도서-IT 모바일)에 이 말이 있으면 그 장르로 본다. 여행이나 어린이처럼 없는 분류는 기타로 둔다 */
const GENRE_WORDS: [RegExp, BookGenre][] = [
  [/만화|라이트노벨/, 'COMIC'],
  [/소설|희곡|에세이/, 'LITERATURE'],
  [/인문/, 'HUMANITIES'],
  [/역사/, 'HISTORY'],
  [/사회|정치/, 'SOCIETY'],
  [/경제|경영/, 'ECONOMY'],
  [/과학/, 'SCIENCE'],
  [/IT|컴퓨터/, 'IT'],
  [/예술/, 'ART'],
  [/자기계발/, 'SELF_HELP'],
];

const processText = (value: unknown) => (typeof value === 'string' && value.trim()) || null;

const processItem = (value: unknown) => {
  const item = (value ?? {}) as Record<string, unknown>;
  const title = processText(item.title);
  if (!title) return [];
  const isbn = processText(item.isbn13);
  return [
    {
      title,
      author: processText(item.author),
      publisher: processText(item.publisher),
      publishedOn: processText(item.publishDate),
      isbn13: isbn && processIsbn13(isbn),
      coverUrl: processYes24Url(item.cover),
      sourceUrl: processYes24Url(item.link),
      genre: GENRE_WORDS.find(([word]) => word.test(processText(item.goodsSortNm) ?? ''))?.[1] ?? null,
      total: typeof item.pages === 'number' && Number.isInteger(item.pages) && item.pages > 0 ? item.pages : null,
    },
  ];
};

export const processYes24Search = async (text: string, type: SearchType) => {
  const isbn13 = processIsbn13(text);
  // detail=Y여야 쪽수가 온다
  const [path, query] = isbn13
    ? ['itemDetail', { searchType: 'ISBN13', query: isbn13, detail: 'Y' }]
    : ['itemList', { query: text, category: type, pageSize: '20', detail: 'Y' }];
  const response = await fetch(`https://apis.yes24.com/v1/goods/${path}?${new URLSearchParams(query)}`, {
    headers: { 'X-Api-Key': process.env.YES24_API_KEY! },
    signal: AbortSignal.timeout(10_000),
  });
  // 결과가 없을 때도 404로 답한다
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`YES24 요청 실패 (${response.status}): ${(await response.text()).slice(0, 300)}`);
  const body = (await response.json()) as { data?: { items?: unknown } } | null;
  if (!Array.isArray(body?.data?.items)) throw new Error('YES24 응답에 책 목록이 없습니다');
  return body.data.items.flatMap(processItem);
};
