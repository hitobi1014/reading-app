import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { processSetCookie } from '../auth/signed-cookie.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday } from '../tasks/task-date.js';

const realFetch = globalThis.fetch;
const createdUserIds: string[] = [];
let app: NestExpressApplication;
let prisma: PrismaService;
let baseUrl: string;

before(async () => {
  app = await createApp();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env.YES24_API_KEY = 'test-yes24';
});

after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await app.close();
});

const processUser = async () => {
  const user = await prisma.user.create({
    data: { provider: 'GOOGLE', providerUserId: `test-${randomUUID()}`, nickname: '지은' },
  });
  createdUserIds.push(user.id);
  let cookie = '';
  const res = { cookie: (name: string, value: string) => (cookie = `${name}=${value}`) };
  processSetCookie(res as unknown as ExpressResponse, 'session', { userId: user.id });
  return { id: user.id, cookie };
};

const processRequest = (cookie: string, method: string, path: string, body?: object) =>
  realFetch(`${baseUrl}/api${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processId = async (cookie: string, path: string, body: object) => {
  const response = await processRequest(cookie, 'POST', path, body);
  assert.equal(response.status, 201);
  return ((await response.json()) as { id: string }).id;
};

type Book = {
  id: string;
  title: string;
  author: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  total: number | null;
  status: string;
  startedOn: string | null;
  finishedOn: string | null;
};

const PAPER = { title: '클린 코드', format: 'PAPER', progressUnit: 'PAGE', status: 'PLANNED' };
const today = processToday().toISOString().slice(0, 10);
const yesterday = new Date(processToday().getTime() - DAY).toISOString().slice(0, 10);
const tomorrow = new Date(processToday().getTime() + DAY).toISOString().slice(0, 10);

const processBook = async (cookie: string, id: string) =>
  (await (await processRequest(cookie, 'GET', `/books/${id}`)).json()) as Book;

// YES24 응답만 가짜로 바꾸고, 보낸 요청을 돌려준다
const processYes24 = (response: () => Response) => {
  const requests: { url: URL; key: string | null }[] = [];
  globalThis.fetch = async (input, init) => {
    requests.push({ url: new URL(String(input)), key: new Headers(init?.headers).get('x-api-key') });
    return response();
  };
  return requests;
};

test('YES24에서 검색해 필요한 값만 돌려주고, 서재에 있는 책을 알려 준다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, isbn13: '9788966260959' });
  const requests = processYes24(() =>
    Response.json({
      success: true,
      data: {
        items: [
          {
            title: '클린 코드',
            author: '로버트 C. 마틴',
            publisher: '인사이트',
            publishDate: '2013-12-24',
            isbn13: '9788966260959',
            cover: 'https://image.yes24.com/goods/1/L',
            link: 'https://www.yes24.com/product/goods/1',
            pages: 584,
          },
          { title: '이상한 값', isbn13: '', cover: 'https://evil.example/yes24.com', link: 'javascript:alert(1)', pages: 0 },
          { author: '제목 없음' },
        ],
      },
    }),
  );

  const response = await processRequest(cookie, 'GET', `/books/search?type=BOOK&q=${encodeURIComponent('클린 코드')}`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [
    {
      title: '클린 코드',
      author: '로버트 C. 마틴',
      publisher: '인사이트',
      publishedOn: '2013-12-24',
      isbn13: '9788966260959',
      coverUrl: 'https://image.yes24.com/goods/1/L',
      sourceUrl: 'https://www.yes24.com/product/goods/1',
      total: 584,
      bookId: id,
    },
    {
      title: '이상한 값',
      author: null,
      publisher: null,
      publishedOn: null,
      isbn13: null,
      coverUrl: null,
      sourceUrl: null,
      total: null,
      bookId: null,
    },
  ]);
  assert.equal(requests[0].key, 'test-yes24');
  assert.equal(requests[0].url.pathname, '/v1/goods/itemList');
  assert.equal(requests[0].url.searchParams.get('query'), '클린 코드');
  assert.equal(requests[0].url.searchParams.get('category'), 'BOOK');

  // 10자리 ISBN은 13자리로 바꿔 상세 조회로 찾는다
  await processRequest(cookie, 'GET', '/books/search?type=BOOK&q=89-6626-095-0');
  assert.equal(requests[1].url.pathname, '/v1/goods/itemDetail');
  assert.equal(requests[1].url.searchParams.get('query'), '9788966260959');
});

test('검색 결과가 없는 것과 검색에 실패한 것을 구분한다', async () => {
  const { cookie } = await processUser();
  const processStatus = async (path = '/books/search?type=BOOK&q=a') => (await processRequest(cookie, 'GET', path)).status;

  processYes24(() => Response.json({ success: false, errorCode: 'SEARCH_001' }, { status: 404 }));
  const empty = await processRequest(cookie, 'GET', '/books/search?type=BOOK&q=a');
  assert.deepEqual([empty.status, await empty.json()], [200, []]);

  processYes24(() => Response.json({ success: false, errorCode: 'AUTH_002' }, { status: 401 }));
  assert.equal(await processStatus(), 502);
  processYes24(() => Response.json({ success: true, data: null }));
  assert.equal(await processStatus(), 502);

  const requests = processYes24(() => Response.json({}));
  assert.equal(await processStatus('/books/search?type=BOOK&q=%20'), 400);
  assert.equal(await processStatus('/books/search?type=MUSIC&q=a'), 400);
  assert.equal((await processRequest('', 'GET', '/books/search?type=BOOK&q=a')).status, 401);
  delete process.env.YES24_API_KEY;
  assert.equal(await processStatus(), 503);
  assert.equal(requests.length, 0);
});

test('책을 등록하고, 같은 ISBN은 있던 책을 알려 준다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', {
    ...PAPER,
    title: ' 클린 코드 ',
    author: '',
    isbn13: '9788966260959',
    coverUrl: 'https://evil.example/a.png',
    total: 584,
  });
  const book = await processBook(cookie, id);
  assert.deepEqual([book.title, book.author, book.coverUrl, book.total, book.startedOn], ['클린 코드', null, null, 584, null]);

  const again = await processRequest(cookie, 'POST', '/books', { ...PAPER, isbn13: '9788966260959' });
  assert.equal(again.status, 409);
  assert.equal(((await again.json()) as { id: string }).id, id);

  // 다른 사람은 같은 책을 등록할 수 있고, ISBN이 없는 책은 여러 번 등록된다
  const { cookie: otherCookie } = await processUser();
  await processId(otherCookie, '/books', { ...PAPER, isbn13: '9788966260959' });
  await processId(cookie, '/books', { ...PAPER, format: 'WEB_NOVEL', progressUnit: 'EPISODE' });
  await processId(cookie, '/books', { ...PAPER, format: 'WEB_NOVEL', progressUnit: 'EPISODE' });
  assert.equal(((await (await processRequest(cookie, 'GET', '/books')).json()) as Book[]).length, 3);

  for (const wrong of [
    { title: ' ' },
    { format: 'MUSIC' },
    { progressUnit: 'MINUTE' },
    { total: 0 },
    { total: 1.5 },
    { status: 'DONE' },
  ]) {
    assert.equal((await processRequest(cookie, 'POST', '/books', { ...PAPER, ...wrong })).status, 400);
  }
});

test('상태를 바꾸면 시작한 날과 다 읽은 날을 채우고 지운다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', PAPER);
  const processPatch = async (body: object) => {
    const { status } = await processRequest(cookie, 'PATCH', `/books/${id}`, body);
    const { startedOn, finishedOn } = await processBook(cookie, id);
    return [status, startedOn, finishedOn];
  };

  assert.deepEqual(await processPatch({ status: 'READING' }), [204, today, null]);
  assert.deepEqual(await processPatch({ startedOn: yesterday }), [204, yesterday, null]);
  assert.deepEqual(await processPatch({ status: 'FINISHED' }), [204, yesterday, today]);
  assert.deepEqual(await processPatch({ title: '클린 코드 2판' }), [204, yesterday, today]);
  assert.deepEqual(await processPatch({ startedOn: today, finishedOn: yesterday }), [400, yesterday, today]);
  assert.deepEqual(await processPatch({ finishedOn: tomorrow }), [400, yesterday, today]);
  assert.deepEqual(await processPatch({ status: 'READING' }), [204, yesterday, null]);
  assert.deepEqual(await processPatch({ status: 'DROPPED' }), [204, yesterday, null]);
  assert.deepEqual(await processPatch({ status: 'PLANNED' }), [204, null, null]);
  // 예전에 읽은 책은 시작한 날을 몰라도 된다
  assert.deepEqual(await processPatch({ status: 'FINISHED', finishedOn: yesterday }), [204, null, yesterday]);
});

test('다른 사람의 책은 보거나 고치거나 지울 수 없다', async () => {
  const { cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const id = await processId(cookie, '/books', PAPER);
  assert.equal((await processRequest(otherCookie, 'GET', `/books/${id}`)).status, 404);
  assert.equal((await processRequest(otherCookie, 'PATCH', `/books/${id}`, { title: 'x' })).status, 404);
  assert.equal((await processRequest(otherCookie, 'DELETE', `/books/${id}`)).status, 404);
  assert.deepEqual(await (await processRequest(otherCookie, 'GET', '/books')).json(), []);
  assert.equal((await processRequest(cookie, 'DELETE', `/books/${id}`)).status, 204);
  assert.equal((await processRequest(cookie, 'GET', `/books/${id}`)).status, 404);
});
