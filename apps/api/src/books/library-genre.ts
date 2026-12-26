import type { BookGenre } from '../generated/prisma/client.js';

/**
 * 도서관의 한국십진분류(KDC) 세 자리, 또는 ISBN 부가기호의 내용분류 두 자리를 장르로 묶는다. 위에서부터 먼저 맞는 것을 쓴다.
 * 부가기호 표: https://nl.go.kr/seoji/contents/S20101050000.do
 */
const GENRE_CODES: [RegExp, BookGenre][] = [
  [/^(00[45]|566|00$)/, 'IT'],
  [/^(199|19$)/, 'SELF_HELP'],
  [/^657/, 'COMIC'],
  [/^32/, 'ECONOMY'],
  [/^3/, 'SOCIETY'],
  [/^[127]/, 'HUMANITIES'],
  [/^(4|5[3-6])/, 'SCIENCE'],
  [/^6[0-8]/, 'ART'],
  [/^8/, 'LITERATURE'],
  // 98은 여행과 지리라서 역사에 넣지 않는다
  [/^9[0-79]/, 'HISTORY'],
];

/** 국립중앙도서관에서 ISBN으로 분류를 찾아 장르로 바꾼다. 책이 없거나 맞는 장르가 없으면 null */
export const processLibraryGenre = async (isbn13: string) => {
  // https://www.nl.go.kr/NL/contents/N31101030500.do
  const query = { cert_key: process.env.NL_API_KEY!, result_style: 'json', page_no: '1', page_size: '1', isbn: isbn13 };
  const response = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?${new URLSearchParams(query)}`, {
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  const body = response.ok && text.startsWith('{') ? (JSON.parse(text) as { docs?: unknown }) : null;
  // 키가 틀려도 200으로 답하고 docs가 없다
  if (!Array.isArray(body?.docs)) throw new Error(`국립중앙도서관 요청 실패 (${response.status}): ${text.slice(0, 300)}`);

  const book = (body.docs[0] ?? {}) as Record<string, unknown>;
  const addCode = /^\d{5}$/.test(String(book.EA_ADD_CODE)) ? String(book.EA_ADD_CODE) : '';
  // 둘째 자리 7은 그림책과 만화다. 첫째 자리 7은 어린이 책이라 그림책일 때가 많아 만화로 보지 않는다
  if (/^[^7]7/.test(addCode)) return 'COMIC';
  // KDC는 비어 있는 책이 많아 그때는 부가기호를 쓴다
  const code = /^\d{3}/.exec(String(book.KDC))?.[0] ?? addCode.slice(2, 4);
  return GENRE_CODES.find(([pattern]) => pattern.test(code))?.[1] ?? null;
};
