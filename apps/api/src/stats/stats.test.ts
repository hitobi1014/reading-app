import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { processSetCookie } from '../auth/signed-cookie.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday } from '../tasks/task-date.js';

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
  fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processId = async (cookie: string, path: string, body: object) => {
  const response = await processRequest(cookie, 'POST', path, body);
  assert.equal(response.status, 201);
  return ((await response.json()) as { id: string }).id;
};

const processDaysAgo = (count: number) => new Date(processToday().getTime() - count * DAY).toISOString().slice(0, 10);

const processStats = async (cookie: string) => {
  const response = await processRequest(cookie, 'GET', '/stats');
  assert.equal(response.status, 200);
  return (await response.json()) as {
    streak: { current: number; longest: number };
    days: {
      date: string;
      pages: number;
      logs: { startValue: number; endValue: number; book: { id: string; title: string } }[];
    }[];
    months: { month: string; bookCount: number; pages: number }[];
    finishedBooks: { genre: string | null; rating: number | null }[];
  };
};

test('월별 완독 수와 쪽수가 직접 센 값과 같다', async () => {
  const { id: userId, cookie } = await processUser();
  const today = processToday();
  const processMonthDay = (monthsAgo: number, day: number) =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, day)).toISOString().slice(0, 10);
  const processLogs = async (body: object, logs: [string, number, number][]) => {
    const id = await processId(cookie, '/books', { title: '책', status: 'READING', ...body });
    for (const [date, startValue, endValue] of logs) await processId(cookie, `/books/${id}/logs`, { date, startValue, endValue });
    return id;
  };
  // 두 달 전 1일과 마지막 날(지난달 0일)은 그 달에, 13개월 전은 어디에도 세지 않는다
  await processLogs({ format: 'PAPER', progressUnit: 'PAGE', total: 300 }, [
    [processMonthDay(2, 1), 0, 100],
    [processMonthDay(1, 0), 100, 130],
    [processMonthDay(12, 28), 200, 300],
  ]);
  await processLogs({ format: 'EBOOK', progressUnit: 'PERCENT', total: 200 }, [[processMonthDay(2, 5), 0, 10]]);
  await processLogs({ format: 'EBOOK', progressUnit: 'PERCENT' }, [[processMonthDay(2, 5), 0, 10]]);
  await processLogs({ format: 'AUDIOBOOK', progressUnit: 'MINUTE' }, [[processMonthDay(1, 3), 0, 61]]);
  await processLogs({ format: 'WEB_NOVEL', progressUnit: 'EPISODE' }, [[processMonthDay(1, 3), 0, 3]]);
  // 앱을 쓰기 전에 읽은 책은 완독 수에만 센다
  for (const finishedOn of [processMonthDay(1, 2), processMonthDay(1, 20), processMonthDay(11, 1), processMonthDay(12, 28)]) {
    await processId(cookie, '/books', {
      title: '전에 읽은 책',
      format: 'PAPER',
      progressUnit: 'PAGE',
      status: 'FINISHED',
      finishedOn,
    });
  }

  const { months } = await processStats(cookie);
  assert.equal(months.length, 12);
  assert.equal(months[11].month, today.toISOString().slice(0, 7));
  // 100 + 30 + 전체 200쪽의 10% + 쪽수를 몰라 300쪽으로 본 10%
  assert.deepEqual(months[9], { month: processMonthDay(2, 1).slice(0, 7), bookCount: 0, pages: 180 });
  // 61분은 30.5쪽, 3화는 30쪽
  assert.deepEqual(months[10], { month: processMonthDay(1, 1).slice(0, 7), bookCount: 2, pages: 61 });
  assert.deepEqual([months[0].bookCount, months[0].pages], [1, 0]);
  assert.equal(await prisma.readingLog.count({ where: { userId } }), 7);

  const other = await processStats((await processUser()).cookie);
  assert.ok(other.months.every(({ bookCount, pages }) => bookCount === 0 && pages === 0));
  assert.deepEqual(other.streak, { current: 0, longest: 0 });
  assert.equal((await fetch(`${baseUrl}/api/stats`)).status, 401);
});

test('장르와 별점은 내가 완독한 책의 것만 준다', async () => {
  const { cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const book = { title: '책', format: 'PAPER', progressUnit: 'PAGE', status: 'FINISHED', finishedOn: '2020-05-01' };
  for (const [owner, body] of [
    [cookie, { genre: 'SCIENCE', rating: 4.5 }],
    [cookie, {}],
    [cookie, { genre: 'IT', rating: 5, status: 'DROPPED' }],
    [otherCookie, { genre: 'COMIC', rating: 1 }],
  ] as const) {
    await processId(owner, '/books', { ...book, ...body });
  }
  const { finishedBooks } = await processStats(cookie);
  assert.deepEqual(
    finishedBooks.toSorted((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
    [
      { genre: 'SCIENCE', rating: 4.5 },
      { genre: null, rating: null },
    ],
  );
});

test('이어서 읽은 날은 어제까지 이어졌으면 세고, 하루를 넘게 쉬면 끊긴다', async () => {
  const { cookie } = await processUser();
  const processBook = () =>
    processId(cookie, '/books', { title: '책', format: 'WEB_NOVEL', progressUnit: 'EPISODE', status: 'READING' });
  const [bookId, otherId] = [await processBook(), await processBook()];
  let position = 0;
  const processRead = (daysAgo: number, id = bookId) =>
    processId(cookie, `/books/${id}/logs`, { date: processDaysAgo(daysAgo), startValue: position, endValue: ++position });

  for (const daysAgo of [10, 9, 8, 7, 2]) await processRead(daysAgo);
  assert.deepEqual((await processStats(cookie)).streak, { current: 0, longest: 4 });
  await processRead(1);
  // 같은 날 다른 책을 읽어도 하루다
  await processRead(1, otherId);
  assert.deepEqual((await processStats(cookie)).streak, { current: 2, longest: 4 });
  await processRead(0);
  assert.deepEqual((await processStats(cookie)).streak, { current: 3, longest: 4 });
});

test('잔디는 53주 안에 읽은 날만 그날의 쪽수와 기록을 함께 준다', async () => {
  const { cookie } = await processUser();
  const today = processToday();
  const firstDaysAgo = 52 * 7 + ((today.getUTCDay() + 6) % 7);
  const paperId = await processId(cookie, '/books', {
    title: '종이책',
    format: 'PAPER',
    progressUnit: 'PAGE',
    status: 'READING',
  });
  const audioId = await processId(cookie, '/books', {
    title: '오디오북',
    format: 'AUDIOBOOK',
    progressUnit: 'MINUTE',
    status: 'READING',
  });
  for (const [id, daysAgo, startValue, endValue] of [
    [paperId, firstDaysAgo + 1, 0, 10],
    [paperId, firstDaysAgo, 10, 30],
    [paperId, 0, 30, 45],
    [audioId, 0, 0, 40],
  ] as const) {
    await processId(cookie, `/books/${id}/logs`, { date: processDaysAgo(daysAgo), startValue, endValue });
  }

  const { days } = await processStats(cookie);
  assert.deepEqual(
    days.map(({ date, pages }) => [date, pages]),
    [
      [processDaysAgo(firstDaysAgo), 20],
      [processDaysAgo(0), 35],
    ],
  );
  assert.deepEqual(
    days[1].logs.map(({ startValue, endValue, book }) => [book.id, book.title, startValue, endValue]),
    [
      [paperId, '종이책', 30, 45],
      [audioId, '오디오북', 0, 40],
    ],
  );
  assert.deepEqual((await processStats((await processUser()).cookie)).days, []);
});
