import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { processSetCookie } from '../auth/signed-cookie.js';
import { processReadingHabit } from '../habits/reading-habit.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processNowTime, processToday } from '../tasks/task-date.js';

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
  genre: string | null;
  id: string;
  title: string;
  author: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  total: number | null;
  status: string;
  startedOn: string | null;
  finishedOn: string | null;
  position: number;
  logs: { id: string; date: string; time: string | null; startValue: number; endValue: number }[];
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
            goodsSortNm: '국내도서-IT 모바일',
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
      genre: 'IT',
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
      genre: null,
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

test('YES24의 분류로 장르를 정하고, 맞는 장르가 없으면 비워 둔다', async () => {
  const { cookie } = await processUser();
  const genres = {
    '국내도서-소설/시/희곡': 'LITERATURE',
    '국내도서-에세이': 'LITERATURE',
    '국내도서-인문': 'HUMANITIES',
    '국내도서-역사': 'HISTORY',
    '국내도서-사회 정치': 'SOCIETY',
    '국내도서-경제 경영': 'ECONOMY',
    '국내도서-자연과학': 'SCIENCE',
    '국내도서-예술': 'ART',
    '국내도서-자기계발': 'SELF_HELP',
    '국내도서-만화/라이트노벨': 'COMIC',
    '국내도서-여행': null,
    국내도서: null,
  };
  const items = Object.keys(genres).map((goodsSortNm) => ({ title: '책', goodsSortNm }));
  processYes24(() => Response.json({ data: { items } }));
  const response = await processRequest(cookie, 'GET', '/books/search?type=BOOK&q=a');
  const found = (await response.json()) as { genre: string | null }[];
  assert.deepEqual(
    found.map(({ genre }) => genre),
    Object.values(genres),
  );
});

test('이미 등록한 책의 빈 장르만 YES24의 분류로 채운다', async () => {
  const { cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, isbn13: '9788966260959' });
  const pickedId = await processId(cookie, '/books', { ...PAPER, isbn13: '9788937460449', genre: 'ART' });
  const noIsbnId = await processId(cookie, '/books', PAPER);
  const processFill = (bookId: string, by = cookie) => processRequest(by, 'POST', `/books/${bookId}/genre`);

  // 맞는 장르가 없거나 YES24에 없는 책은 그대로 둔다
  processYes24(() => Response.json({ data: { items: [{ title: '책', goodsSortNm: '국내도서-여행' }] } }));
  assert.deepEqual(await (await processFill(id)).json(), { genre: null });
  processYes24(() => Response.json({}, { status: 404 }));
  assert.deepEqual(await (await processFill(id)).json(), { genre: null });
  processYes24(() => Response.json({}, { status: 500 }));
  assert.equal((await processFill(id)).status, 502);

  const requests = processYes24(() => Response.json({ data: { items: [{ title: '책', goodsSortNm: '국내도서-IT 모바일' }] } }));
  assert.equal((await processFill(id, otherCookie)).status, 404);
  assert.deepEqual(await (await processFill(noIsbnId)).json(), { genre: null });
  assert.equal(requests.length, 0);
  assert.deepEqual(await (await processFill(id)).json(), { genre: 'IT' });
  assert.equal(requests[0].url.searchParams.get('query'), '9788966260959');
  await processFill(pickedId);
  assert.deepEqual([(await processBook(cookie, id)).genre, (await processBook(cookie, pickedId)).genre], ['IT', 'ART']);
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

test('읽은 위치를 기록하면 이어서 시작하고, 읽을 예정이던 책은 읽는 중이 된다', async () => {
  const { id: userId, cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, total: 100 });
  const processStatus = async (body: object) => (await processRequest(cookie, 'POST', `/books/${id}/logs`, body)).status;

  await processId(cookie, `/books/${id}/logs`, { date: yesterday, endValue: 30 });
  assert.equal(await processStatus({ date: today, endValue: 45.25 }), 201);
  const book = await processBook(cookie, id);
  assert.deepEqual([book.status, book.startedOn, book.position], ['READING', yesterday, 45.25]);
  assert.deepEqual(
    book.logs.map(({ id: _id, ...log }) => log),
    [
      { date: today, time: null, startValue: 30, endValue: 45.25 },
      { date: yesterday, time: null, startValue: 0, endValue: 30 },
    ],
  );
  const [listed] = (await (await processRequest(cookie, 'GET', '/books')).json()) as Book[];
  assert.equal(listed.position, 45.25);

  for (const wrong of [
    { endValue: 45 },
    { endValue: 101 },
    { endValue: 50.555 },
    { endValue: 50, status: 'PLANNED' },
    { endValue: '50' },
    {},
    { endValue: 50, date: tomorrow },
  ]) {
    assert.equal(await processStatus({ date: today, ...wrong }), 400);
  }
  assert.equal(await processStatus({ date: today, startValue: 40, endValue: 50 }), 409);
  assert.equal(await processStatus({ date: today, startValue: 60, endValue: 70 }), 201);

  // 같은 기록을 동시에 보내도 하나만 남는다
  const statuses = await Promise.all([1, 2].map(() => processStatus({ date: today, endValue: 80 })));
  assert.equal(statuses.filter((status) => status === 201).length, 1);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'READING' } }), 4);
});

test('기록 단위마다 끝을 넘지 않게 하고, 기록한 뒤에는 단위를 바꾸지 못한다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, format: 'EBOOK', progressUnit: 'PERCENT', total: 300 });
  const processLog = async (endValue: number) =>
    (await processRequest(cookie, 'POST', `/books/${id}/logs`, { date: today, endValue })).status;
  const processPatch = async (body: object) => (await processRequest(cookie, 'PATCH', `/books/${id}`, body)).status;
  assert.equal(await processLog(101), 400);
  assert.equal(await processLog(100), 201);
  assert.equal(await processPatch({ progressUnit: 'PAGE' }), 400);
  assert.equal(await processPatch({ total: 50 }), 204);

  const paperId = await processId(cookie, '/books', PAPER);
  await processId(cookie, `/books/${paperId}/logs`, { date: today, endValue: 120 });
  assert.equal((await processRequest(cookie, 'PATCH', `/books/${paperId}`, { total: 119 })).status, 400);
  assert.equal((await processRequest(cookie, 'PATCH', `/books/${paperId}`, { total: 120, format: 'EBOOK' })).status, 204);
});

test('기록을 고치고 지우면 활동도 함께 바뀌고, 다른 사람은 할 수 없다', async () => {
  const { id: userId, cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const id = await processId(cookie, '/books', PAPER);
  const firstId = await processId(cookie, `/books/${id}/logs`, { date: today, endValue: 30 });
  await processId(cookie, `/books/${id}/logs`, { date: today, endValue: 60 });
  const path = `/books/${id}/logs/${firstId}`;

  assert.equal((await processRequest(otherCookie, 'POST', `/books/${id}/logs`, { date: today, endValue: 90 })).status, 404);
  assert.equal((await processRequest(otherCookie, 'PATCH', path, { endValue: 20 })).status, 404);
  assert.equal((await processRequest(otherCookie, 'DELETE', path)).status, 404);

  assert.equal((await processRequest(cookie, 'PATCH', path, { endValue: 31 })).status, 409);
  assert.equal((await processRequest(cookie, 'PATCH', path, { startValue: 10, endValue: 25, date: yesterday })).status, 204);
  const book = await processBook(cookie, id);
  assert.deepEqual([book.startedOn, book.position, book.logs[1].startValue, book.logs[1].endValue], [yesterday, 60, 10, 25]);
  const event = await prisma.activityEvent.findFirst({ where: { userId, refId: firstId } });
  assert.equal(event?.date.toISOString().slice(0, 10), yesterday);

  assert.equal((await processRequest(cookie, 'DELETE', path)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);
  await processRequest(cookie, 'PATCH', `/books/${id}`, { status: 'FINISHED' });
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 2);
  assert.equal((await processRequest(cookie, 'DELETE', `/books/${id}`)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 0);
});

test('읽는 중이던 책을 완독하면 활동에 남고, 예전에 읽은 책은 남지 않는다', async () => {
  const { id: userId, cookie } = await processUser();
  await processId(cookie, '/books', { ...PAPER, status: 'FINISHED', finishedOn: yesterday });
  const id = await processId(cookie, '/books', { ...PAPER, status: 'READING' });
  const processDates = async () =>
    (await prisma.activityEvent.findMany({ where: { userId, type: 'FINISH' } })).map(({ date }) =>
      date.toISOString().slice(0, 10),
    );
  assert.deepEqual(await processDates(), []);
  await processRequest(cookie, 'PATCH', `/books/${id}`, { status: 'FINISHED' });
  assert.deepEqual(await processDates(), [today]);
  await processRequest(cookie, 'PATCH', `/books/${id}`, { startedOn: null, finishedOn: yesterday });
  assert.deepEqual(await processDates(), [yesterday]);
  await processRequest(cookie, 'PATCH', `/books/${id}`, { status: 'READING' });
  assert.deepEqual(await processDates(), []);
});

test('기록하면서 상태를 함께 바꾼다', async () => {
  const { id: userId, cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, status: 'READING', total: 100 });
  const processStatus = async () => {
    const { status, startedOn, finishedOn } = await processBook(cookie, id);
    return [status, startedOn, finishedOn, await prisma.activityEvent.count({ where: { userId, type: 'FINISH' } })];
  };
  await processId(cookie, `/books/${id}/logs`, { date: today, endValue: 30, status: 'PAUSED' });
  assert.deepEqual(await processStatus(), ['PAUSED', today, null, 0]);
  await processRequest(cookie, 'PATCH', `/books/${id}`, { status: 'READING' });
  await processId(cookie, `/books/${id}/logs`, { date: yesterday, endValue: 100, status: 'FINISHED' });
  assert.deepEqual(await processStatus(), ['FINISHED', yesterday, yesterday, 1]);
});

test('독서 기록에 시각을 남기고, 날짜만 바꾸면 비운다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', PAPER);
  const processTime = async () => (await processBook(cookie, id)).logs[0].time;
  const logId = await processId(cookie, `/books/${id}/logs`, { date: yesterday, time: '21:10', endValue: 10 });
  const processPatch = async (body: object) => {
    const { status } = await processRequest(cookie, 'PATCH', `/books/${id}/logs/${logId}`, body);
    return [status, await processTime()];
  };
  assert.equal(await processTime(), '21:10');
  assert.deepEqual(await processPatch({ endValue: 12 }), [204, '21:10']);
  assert.deepEqual(await processPatch({ time: '24:00' }), [400, '21:10']);
  assert.deepEqual(await processPatch({ time: '23:54' }), [204, '23:54']);
  assert.deepEqual(await processPatch({ date: today }), [204, null]);
  // 시계가 빠른 기기의 시각은 지금으로 저장한다
  const before = processNowTime();
  const [, time] = await processPatch({ time: '23:59' });
  assert.ok(String(time) >= before && String(time) <= processNowTime());
  // 시각을 보내지 않는 옛 화면의 기록도 저장한다
  await processId(cookie, `/books/${id}/logs`, { date: today, endValue: 20 });
  assert.equal(await processTime(), null);
});

test('독서 기록이 있는 날은 독서 습관에 저절로 세고, 습관에서는 바꾸지 못한다', async () => {
  const { id: userId, cookie } = await processUser();
  const { id: habitId } = await prisma.habit.create({ data: { ...processReadingHabit(), userId } });
  type Habit = { title: string; isReading: boolean; startOn: string; logs: { date: string }[] };
  const processHabit = async () => (await (await processRequest(cookie, 'GET', `/habits/${habitId}`)).json()) as Habit;
  const processDates = async () => (await processHabit()).logs.map(({ date }) => date);
  const processEvents = () => prisma.activityEvent.count({ where: { userId, type: 'HABIT_LOG' } });

  const firstId = await processId(cookie, '/books', PAPER);
  const secondId = await processId(cookie, '/books', PAPER);
  const logId = await processId(cookie, `/books/${firstId}/logs`, { date: today, endValue: 10 });
  await processId(cookie, `/books/${secondId}/logs`, { date: today, endValue: 10 });
  assert.deepEqual([await processDates(), await processEvents()], [[today], 1]);

  // 다른 책의 기록이 남아 있으면 오늘도 그대로 센다
  await processRequest(cookie, 'PATCH', `/books/${firstId}/logs/${logId}`, { date: yesterday });
  assert.deepEqual([await processDates(), await processEvents()], [[yesterday, today], 2]);
  assert.equal((await processHabit()).startOn, yesterday);
  await processRequest(cookie, 'DELETE', `/books/${firstId}/logs/${logId}`);
  assert.deepEqual([await processDates(), await processEvents()], [[today], 1]);
  await processRequest(cookie, 'DELETE', `/books/${secondId}`);
  assert.deepEqual([await processDates(), await processEvents()], [[], 0]);

  const processStatus = async (method: string, path: string, body?: object) =>
    (await processRequest(cookie, method, `/habits/${habitId}${path}`, body)).status;
  const input = { title: '독서', startOn: yesterday, frequency: 'WEEKLY', weeklyCount: 5 };
  assert.equal(await processStatus('PUT', `/logs/${today}`, {}), 400);
  assert.equal(await processStatus('DELETE', ''), 404);
  assert.equal(await processStatus('PUT', '', { ...input, title: '운동' }), 400);
  assert.equal(await processStatus('PUT', '', input), 204);
});

test('책을 프로젝트에 연결하면 읽은 기록도 그 프로젝트의 활동이 된다', async () => {
  const { id: userId, cookie } = await processUser();
  const processGoal = (ownerId: string) =>
    prisma.goal.create({ data: { userId: ownerId, title: '글쓰기', startOn: new Date(today), dueOn: new Date(today) } });
  const first = await processGoal(userId);
  const second = await processGoal(userId);
  const processEvents = async () =>
    (await prisma.activityEvent.findMany({ where: { userId }, orderBy: { type: 'asc' } })).map(({ type, goalId }) => [
      type,
      goalId,
    ]);

  const bookId = await processId(cookie, '/books', { ...PAPER, status: 'READING', goalId: first.id });
  await processId(cookie, `/books/${bookId}/logs`, { date: today, endValue: 10, status: 'FINISHED' });
  assert.deepEqual(await processEvents(), [
    ['READING', first.id],
    ['FINISH', first.id],
  ]);

  const processPatch = async (body: object) => (await processRequest(cookie, 'PATCH', `/books/${bookId}`, body)).status;
  assert.equal(await processPatch({ goalId: second.id }), 204);
  assert.deepEqual(await processEvents(), [
    ['READING', second.id],
    ['FINISH', second.id],
  ]);
  // 보내지 않으면 그대로 남는다
  assert.equal(await processPatch({ title: '새 제목' }), 204);
  const processSaved = async () => (await (await processRequest(cookie, 'GET', `/books/${bookId}`)).json()) as { goal: unknown };
  assert.deepEqual((await processSaved()).goal, { id: second.id, title: '글쓰기', parent: null });

  const other = await processGoal((await processUser()).id);
  assert.equal(await processPatch({ goalId: other.id }), 400);
  assert.equal(await processPatch({ goalId: 'wrong' }), 400);

  // 프로젝트를 삭제해도 책과 활동은 남는다
  await prisma.goal.delete({ where: { id: second.id } });
  assert.equal((await processSaved()).goal, null);
  assert.equal((await processEvents()).length, 2);
});

test('읽을 순서를 바꾸면 내 책에만 저장되고, 상태가 바뀌어도 남는다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const [first, second, third] = [
    await processId(cookie, '/books', PAPER),
    await processId(cookie, '/books', PAPER),
    await processId(cookie, '/books', PAPER),
  ];
  const theirs = await processId(other.cookie, '/books', PAPER);
  const processOrder = async (who: string) =>
    ((await (await processRequest(who, 'GET', '/books')).json()) as { sortOrder: number | null }[]).map(
      ({ sortOrder }) => sortOrder,
    );

  assert.equal((await processRequest(cookie, 'PUT', '/books/order', { ids: [second, theirs, first] })).status, 204);
  assert.deepEqual(await processOrder(cookie), [2, 0, null]);
  assert.deepEqual(await processOrder(other.cookie), [null]);
  assert.equal((await processRequest(cookie, 'PATCH', `/books/${second}`, { status: 'READING' })).status, 204);
  assert.deepEqual(await processOrder(cookie), [2, 0, null]);

  for (const ids of [undefined, 'x', [third, 'x']]) {
    assert.equal((await processRequest(cookie, 'PUT', '/books/order', { ids })).status, 400);
  }
});

test('메모를 남기고 고치고 지우면 활동 기록도 함께 바뀐다', async () => {
  const { id: userId, cookie } = await processUser();
  const goal = await prisma.goal.create({ data: { userId, title: '글쓰기', startOn: new Date(today), dueOn: new Date(today) } });
  const bookId = await processId(cookie, '/books', { ...PAPER, format: 'EBOOK', progressUnit: 'PAGE', total: 300 });
  const path = `/books/${bookId}/notes`;
  const processNotes = async () =>
    ((await (await processRequest(cookie, 'GET', `/books/${bookId}`)).json()) as { notes: Record<string, unknown>[] }).notes;
  const processEvents = async () =>
    (await prisma.activityEvent.findMany({ where: { userId, type: 'NOTE' } })).map(({ goalId, date }) => [
      goalId,
      date.toISOString().slice(0, 10),
    ]);

  const id = await processId(cookie, path, { type: 'QUOTE', content: ' 새는 알에서\n나오려고 투쟁한다 ', position: 123 });
  const [{ createdAt, ...created }] = await processNotes();
  assert.deepEqual(created, { id, type: 'QUOTE', content: '새는 알에서\n나오려고 투쟁한다', position: 123, date: today });
  assert.ok(Math.abs(Date.now() - new Date(createdAt as string).getTime()) < 60_000);
  assert.equal((await processRequest(cookie, 'PATCH', `/books/${bookId}`, { goalId: goal.id })).status, 204);
  assert.deepEqual(await processEvents(), [[goal.id, today]]);
  // 위치를 적은 메모가 있으면 쪽수를 %로 바꾸지 못한다
  assert.equal((await processRequest(cookie, 'PATCH', `/books/${bookId}`, { progressUnit: 'PERCENT' })).status, 400);

  assert.equal((await processRequest(cookie, 'PATCH', `${path}/${id}`, { type: 'THOUGHT', position: null })).status, 204);
  const [saved] = await processNotes();
  assert.deepEqual([saved.type, saved.content, saved.position], ['THOUGHT', '새는 알에서\n나오려고 투쟁한다', null]);

  for (const body of [
    { type: 'QUOTE', content: '  ' },
    { type: 'QUOTE', content: 'a'.repeat(5001) },
    { type: 'WRONG', content: '글' },
    { type: 'QUOTE', content: '글', position: 301 },
    { type: 'QUOTE', content: '글', createdAt: '어제' },
  ]) {
    assert.equal((await processRequest(cookie, 'POST', path, body)).status, 400);
  }
  const other = await processUser();
  assert.equal((await processRequest(other.cookie, 'POST', path, { type: 'QUOTE', content: '글' })).status, 404);
  assert.equal((await processRequest(other.cookie, 'PATCH', `${path}/${id}`, { content: '글' })).status, 404);
  assert.equal((await processRequest(other.cookie, 'DELETE', `${path}/${id}`)).status, 404);

  assert.equal((await processRequest(cookie, 'DELETE', `${path}/${id}`)).status, 204);
  assert.deepEqual([await processNotes(), await processEvents()], [[], []]);
  // 되돌린 메모는 원래 남긴 시각을 지킨다. 서울의 0시 30분은 UTC로 전날이다
  const restoredAt = new Date(new Date(yesterday).getTime() - 8.5 * 60 * 60 * 1000).toISOString();
  await processId(cookie, path, { type: 'QUOTE', content: '되돌린 메모', createdAt: restoredAt });
  assert.deepEqual(
    (await processNotes()).map((note) => [note.date, note.createdAt]),
    [[yesterday, restoredAt]],
  );
  assert.deepEqual(await processEvents(), [[goal.id, yesterday]]);
  assert.equal((await processRequest(cookie, 'DELETE', `/books/${bookId}`)).status, 204);
  assert.deepEqual(await processEvents(), []);
});

test('오늘의 메모는 어제까지 쓴 메모를 돌아가며 하루에 하나씩 보여 준다', async () => {
  const { id: userId, cookie } = await processUser();
  const bookId = await processId(cookie, '/books', PAPER);
  const processTodayNote = async (user = cookie) => {
    const response = await processRequest(user, 'GET', '/books/today-note');
    assert.equal(response.status, 200);
    return ((await response.json()) as { note: { content: string; book: { id: string } } | null }).note;
  };
  const processNote = (content: string, date: string) =>
    processId(cookie, `/books/${bookId}/notes`, { type: 'QUOTE', content, createdAt: `${date}T00:00:00.000+09:00` });
  // 날이 바뀐 것처럼 보여 준 날을 하루씩 당긴다
  const processNextDay = () =>
    prisma.$executeRaw`UPDATE "Note" SET "lastShownOn" = "lastShownOn" - 1 WHERE "userId" = ${userId}::uuid`;

  await processNote('오늘 쓴 메모', today);
  assert.equal(await processTodayNote(), null);
  await processNote('둘째', yesterday);
  const firstId = await processNote('첫째', '2026-01-01');

  // 화면을 동시에 여러 번 열어도 같은 메모다
  const opened = await Promise.all([processTodayNote(), processTodayNote(), processTodayNote()]);
  assert.deepEqual(
    opened.map((note) => [note?.content, note?.book.id]),
    Array(3).fill(['첫째', bookId]),
  );
  assert.equal((await processTodayNote())?.content, '첫째');
  await processNextDay();
  assert.equal((await processTodayNote())?.content, '둘째');
  await processNextDay();
  assert.equal((await processTodayNote())?.content, '첫째');

  // 보여 주던 메모를 지우면 다음 메모로 넘어간다
  assert.equal((await processRequest(cookie, 'DELETE', `/books/${bookId}/notes/${firstId}`)).status, 204);
  assert.equal((await processTodayNote())?.content, '둘째');
  assert.equal(await processTodayNote((await processUser()).cookie), null);
});

test('완독 후기는 0.5점 단위로 저장되고 다시 읽는 중으로 되돌려도 남는다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, status: 'READING' });
  const processPatch = async (body: object) => (await processRequest(cookie, 'PATCH', `/books/${id}`, body)).status;
  const processSaved = async () => {
    const book = (await (await processRequest(cookie, 'GET', `/books/${id}`)).json()) as Record<string, unknown>;
    return [book.status, book.rating, book.shortReview, book.longReview];
  };

  assert.equal(await processPatch({ status: 'FINISHED' }), 204);
  assert.deepEqual(await processSaved(), ['FINISHED', null, null, null]);
  assert.equal(await processPatch({ rating: 3.5, shortReview: ' 오래 남을 책 ', longReview: '첫 줄\n둘째 줄' }), 204);
  assert.equal(await processPatch({ status: 'READING' }), 204);
  assert.deepEqual(await processSaved(), ['READING', 3.5, '오래 남을 책', '첫 줄\n둘째 줄']);
  assert.equal(await processPatch({ rating: null, longReview: ' ' }), 204);
  assert.deepEqual(await processSaved(), ['READING', null, '오래 남을 책', null]);

  for (const body of [
    { rating: 0.5 },
    { rating: 5.5 },
    { rating: 3.3 },
    { rating: '4' },
    { shortReview: 'a'.repeat(101) },
    { longReview: 'a'.repeat(10_001) },
  ]) {
    assert.equal(await processPatch(body), 400);
  }
  const other = await processUser();
  assert.equal((await processRequest(other.cookie, 'PATCH', `/books/${id}`, { rating: 1 })).status, 404);
});

test('다시 읽으면 새 회차가 시작되고 지난 회차의 기록과 후기는 그대로 남는다', async () => {
  const { cookie } = await processUser();
  const firstId = await processId(cookie, '/books', { ...PAPER, isbn13: '9788937460449', status: 'READING' });
  const processSaved = async (id: string) =>
    (await (await processRequest(cookie, 'GET', `/books/${id}`)).json()) as Book & {
      round: number;
      rating: number | null;
      notes: unknown[];
      rounds: { id: string; round: number; status: string; rating: number | null }[];
    };
  const processReread = (id: string, user = cookie, body = {}) => processRequest(user, 'POST', `/books/${id}/reread`, body);

  assert.equal((await processReread(firstId)).status, 400);
  await processId(cookie, `/books/${firstId}/logs`, { date: yesterday, endValue: 100, status: 'FINISHED' });
  await processId(cookie, `/books/${firstId}/notes`, { type: 'QUOTE', content: '첫 번째에 남긴 글' });
  await processRequest(cookie, 'PATCH', `/books/${firstId}`, { rating: 4.5, shortReview: '좋았다' });
  const before = await processSaved(firstId);

  assert.equal((await processReread(firstId, (await processUser()).cookie)).status, 404);
  // 두 번 눌러도 하나만 생긴다
  const tried = await Promise.all([processReread(firstId), processReread(firstId)]);
  assert.deepEqual(tried.map(({ status }) => status).sort(), [201, 409]);
  const { id: secondId } = (await tried.find(({ status }) => status === 201)!.json()) as { id: string };
  const second = await processSaved(secondId);
  assert.deepEqual(
    [second.round, second.title, second.status, second.startedOn, second.position, second.rating, second.logs, second.notes],
    [2, before.title, 'READING', today, 0, null, [], []],
  );
  assert.deepEqual(
    second.rounds.map(({ id, round, rating }) => [id, round, rating]),
    [
      [firstId, 1, 4.5],
      [secondId, 2, null],
    ],
  );
  assert.deepEqual({ ...(await processSaved(firstId)), rounds: [] }, { ...before, rounds: [] });

  // 처음부터 같은 구간을 다시 기록할 수 있고, 지난 회차에서는 다시 시작하지 못한다
  await processId(cookie, `/books/${secondId}/logs`, { date: today, endValue: 50 });
  assert.equal((await processReread(firstId)).status, 409);

  // 같은 책을 추가하면 지난 회차를 지운 뒤에도 마지막 회차를 알려 준다
  const processAdd = async () => {
    const response = await processRequest(cookie, 'POST', '/books', { ...PAPER, isbn13: '9788937460449' });
    return [response.status, ((await response.json()) as { id: string }).id];
  };
  assert.deepEqual(await processAdd(), [409, secondId]);
  assert.equal((await processRequest(cookie, 'DELETE', `/books/${firstId}`)).status, 204);
  assert.deepEqual(await processAdd(), [409, secondId]);
});

test('올해의 책은 그해에 완독한 내 책 한 권만 고르고, 완독한 해가 바뀌면 풀린다', async () => {
  const { cookie } = await processUser();
  const processFinished = (finishedOn: string) => processId(cookie, '/books', { ...PAPER, status: 'FINISHED', finishedOn });
  const [first, second, old] = [
    await processFinished('2025-01-01'),
    await processFinished('2025-12-31'),
    await processFinished('2024-12-31'),
  ];
  const processPick = async (year: string, id: unknown, user = cookie) =>
    (await processRequest(user, 'PUT', `/books/best/${year}`, { id })).status;
  const processBest = async () => {
    const books = (await (await processRequest(cookie, 'GET', '/books')).json()) as { id: string; bestYear: number | null }[];
    return books.filter(({ bestYear }) => bestYear).map(({ id, bestYear }) => [id, bestYear]);
  };

  assert.equal(await processPick('2025', first), 204);
  assert.equal(await processPick('2024', old), 204);
  assert.equal(await processPick('2025', second), 204);
  assert.deepEqual(await processBest(), [
    [second, 2025],
    [old, 2024],
  ]);

  assert.equal(await processPick('2025', old), 400);
  assert.equal(await processPick('2025', undefined), 400);
  assert.equal(await processPick('올해', first), 400);
  assert.equal(await processPick('2025', first, (await processUser()).cookie), 400);
  assert.equal(await processPick('2025', await processId(cookie, '/books', { ...PAPER, status: 'READING' })), 400);
  assert.equal((await processBest()).length, 2);

  // 제목만 바꾸면 그대로고, 완독한 날을 다른 해로 바꾸면 풀린다
  await processRequest(cookie, 'PATCH', `/books/${second}`, { title: '새 제목' });
  assert.equal((await processBest()).length, 2);
  await processRequest(cookie, 'PATCH', `/books/${second}`, { finishedOn: '2024-06-01' });
  assert.deepEqual(await processBest(), [[old, 2024]]);
  assert.equal(await processPick('2024', null), 204);
  assert.deepEqual(await processBest(), []);
});

test('장르를 고르고, 비우고, 다시 읽을 때 이어 쓴다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, status: 'FINISHED', genre: 'SCIENCE' });
  const processGenre = async (bookId = id) => ((await processBook(cookie, bookId)) as unknown as { genre: string | null }).genre;
  const processPatch = async (genre: unknown) => (await processRequest(cookie, 'PATCH', `/books/${id}`, { genre })).status;

  assert.equal(await processGenre(await processId(cookie, `/books/${id}/reread`, {})), 'SCIENCE');
  await processRequest(cookie, 'PATCH', `/books/${id}`, { title: '새 제목' });
  assert.equal(await processGenre(), 'SCIENCE');
  assert.equal(await processPatch('요리'), 400);
  assert.equal(await processPatch(null), 204);
  assert.equal(await processGenre(), null);
});

test('같은 고유 번호로 여러 번 보낸 독서 기록과 메모는 한 번만 저장한다', async () => {
  const { id: userId, cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const bookId = await processId(cookie, '/books', { ...PAPER, status: 'READING' });
  const otherBookId = await processId(otherCookie, '/books', { ...PAPER, status: 'READING' });
  const today = processToday().toISOString().slice(0, 10);
  for (const [path, body, type] of [
    ['logs', { date: today, endValue: 30 }, 'READING'],
    ['notes', { type: 'THOUGHT', content: '비행기에서' }, 'NOTE'],
  ] as const) {
    const id = randomUUID();
    const processSend = (user = cookie, book = bookId, sent: unknown = id) =>
      processRequest(user, 'POST', `/books/${book}/${path}`, { ...body, id: sent });
    const responses = await Promise.all([processSend(), processSend(), processSend()]);
    for (const response of [...responses, await processSend()]) {
      assert.deepEqual([response.status, await response.json()], [201, { id }]);
    }
    assert.equal(await prisma.activityEvent.count({ where: { userId, type } }), 1);

    // 다른 사람의 번호를 보내면 저장하지 않고, 있던 기록도 그대로다
    assert.equal((await processSend(otherCookie, otherBookId)).status, 409);
    assert.equal((await processSend(cookie, bookId, '1')).status, 400);
  }
  const detail = (await (await processRequest(cookie, 'GET', `/books/${bookId}`)).json()) as { logs: []; notes: [] };
  assert.deepEqual([detail.logs.length, detail.notes.length], [1, 1]);
});
