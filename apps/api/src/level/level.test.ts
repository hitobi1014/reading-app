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
import { BookGenre } from '../generated/prisma/client.js';
import { processReadingHabit } from '../habits/reading-habit.js';
import { DAY, processToday, processWeekStart } from '../tasks/task-date.js';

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

type Level = {
  level: number;
  seenLevel: number;
  xp: number;
  startXp: number;
  nextXp: number | null;
  quests: { key: string; value: number; target: number; xp: number }[];
  badges: { key: string; value: number; target: number; earnedAt: string | null; isSeen: boolean }[];
};

const PAPER = { title: '책', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' };

const processLevel = async (cookie: string) => {
  const response = await processRequest(cookie, 'GET', '/level');
  assert.equal(response.status, 200);
  return (await response.json()) as Level;
};
const processEarned = ({ badges }: Level) => badges.filter(({ earnedAt }) => earnedAt).map(({ key }) => key);

test('지금까지의 기록이 XP로 반영되고, 여러 번 불러와도 보상은 한 번만 센다', async () => {
  const { id: userId, cookie } = await processUser();
  const empty = await processLevel(cookie);
  assert.deepEqual([empty.level, empty.xp, empty.startXp, empty.nextXp], [1, 0, 0, 100]);
  assert.deepEqual(processEarned(empty), []);

  // 지난주 월, 화, 수에 40쪽씩: 120쪽 + 3일 읽기 40 + 100쪽 읽기 30 = 190XP
  const lastMonday = new Date(processWeekStart(processToday()).getTime() - 7 * DAY).getTime();
  const processDay = (offset: number) => new Date(lastMonday + offset * DAY).toISOString().slice(0, 10);
  const bookId = await processId(cookie, '/books', { ...PAPER, total: 300, startedOn: processDay(0) });
  for (const day of [0, 1, 2]) {
    await processId(cookie, `/books/${bookId}/logs`, { date: processDay(day), startValue: day * 40, endValue: (day + 1) * 40 });
  }
  assert.equal((await processLevel(cookie)).xp, 190);

  // 이번 주에 메모 2개: 메모 10 + 메모 퀘스트 30 = 40XP
  const noteId = await processId(cookie, `/books/${bookId}/notes`, { type: 'THOUGHT', content: '하나' });
  await processId(cookie, `/books/${bookId}/notes`, { type: 'THOUGHT', content: '둘' });
  // 끝낸 할 일 5XP, 습관 체크 5XP
  const taskId = await processId(cookie, '/tasks', { title: '할 일' });
  await processRequest(cookie, 'PUT', `/tasks/${taskId}/done`, { isDone: true });
  await prisma.activityEvent.create({ data: { userId, type: 'HABIT_LOG', date: processToday(), refId: randomUUID() } });
  // 완독 50XP. 앱을 쓰기 전에 읽은 책은 세지 않는다
  await processRequest(cookie, 'PATCH', `/books/${bookId}`, { status: 'FINISHED' });
  await processId(cookie, '/books', { ...PAPER, status: 'FINISHED', finishedOn: '2020-01-01' });

  const saved = await processLevel(cookie);
  assert.equal(saved.xp, 190 + 40 + 5 + 5 + 50);
  assert.deepEqual([saved.level, saved.startXp, saved.nextXp], [2, 100, 300]);
  assert.deepEqual(
    saved.quests.map(({ key, value }) => [key, value]),
    [
      ['READ_DAYS', 0],
      ['READ_PAGES', 0],
      ['NOTE', 2],
    ],
  );
  assert.equal((await processLevel(cookie)).xp, saved.xp);

  // 기록을 지우면 XP도 줄지만 메모가 하나 남아 퀘스트 보상은 그대로다
  await processRequest(cookie, 'DELETE', `/books/${bookId}/notes/${noteId}`);
  assert.equal((await processLevel(cookie)).xp, saved.xp - 5);
  assert.equal((await processLevel((await processUser()).cookie)).xp, 0);
  assert.equal((await fetch(`${baseUrl}/api/level`)).status, 401);
});

test('공부는 하루에 한 번만 XP를 주고, 퀘스트와 배지, 독서 통계는 바꾸지 않는다', async () => {
  const { cookie } = await processUser();
  const processStats = async () => (await processRequest(cookie, 'GET', '/stats')).json();
  const before = await processLevel(cookie);
  const stats = await processStats();
  const today = processToday().toISOString().slice(0, 10);
  const yesterday = new Date(processToday().getTime() - DAY).toISOString().slice(0, 10);
  const study = { type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터', total: 8, startOn: yesterday };
  const id = await processId(cookie, '/studies', { ...study, title: '코틀린' });
  const otherId = await processId(cookie, '/studies', { ...study, title: '타입스크립트' });
  const processXp = async () => (await processLevel(cookie)).xp;

  const logId = await processId(cookie, `/studies/${id}/logs`, { date: today, startValue: 1, endValue: 1 });
  await processId(cookie, `/studies/${id}/logs`, { date: today, memo: '저녁에 한 번 더' });
  assert.equal(await processXp(), 5);
  await processId(cookie, `/studies/${id}/logs`, { date: yesterday, memo: '머리말' });
  await processId(cookie, `/studies/${otherId}/logs`, { date: today, memo: '1장' });
  assert.equal(await processXp(), 15);
  await processRequest(cookie, 'PATCH', `/studies/${id}`, { status: 'DONE' });
  assert.equal(await processXp(), 65);

  const { quests, badges } = await processLevel(cookie);
  assert.deepEqual([quests, badges], [before.quests, before.badges]);
  assert.deepEqual(await processStats(), stats);
  const { recordedDays } = await (await processRequest(cookie, 'GET', `/plans/year/${today.slice(0, 4)}-01-01`)).json();
  assert.ok(recordedDays.includes(today));

  // 그날의 다른 기록이 남아 있으면 그대로다
  await processRequest(cookie, 'DELETE', `/studies/${id}/logs/${logId}`);
  assert.equal(await processXp(), 65);
  await processRequest(cookie, 'DELETE', `/studies/${id}`);
  assert.equal(await processXp(), 5);
});

test('단위가 다른 기록도 쪽수로 바꿔 XP를 세고, 독서 습관은 따로 더하지 않는다', async () => {
  const { id: userId, cookie } = await processUser();
  await prisma.habit.create({ data: { userId, ...processReadingHabit() } });
  const processLog = async (body: object, endValue: number) => {
    const id = await processId(cookie, '/books', { ...PAPER, ...body });
    await processId(cookie, `/books/${id}/logs`, { date: processToday().toISOString().slice(0, 10), startValue: 0, endValue });
  };
  await processLog({ format: 'EBOOK', progressUnit: 'PERCENT', total: 200 }, 10);
  await processLog({ format: 'AUDIOBOOK', progressUnit: 'MINUTE' }, 40);
  await processLog({ format: 'WEB_NOVEL', progressUnit: 'EPISODE' }, 3);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'HABIT_LOG' } }), 1);
  assert.equal((await processLevel(cookie)).xp, 20 + 20 + 30);
});

test('레벨은 정해진 누적 XP에서 오르고 30에서 멈춘다', async () => {
  const { cookie } = await processUser();
  const id = await processId(cookie, '/books', { ...PAPER, total: 100_000 });
  let read = 0;
  const processRead = async (endValue: number) => {
    await processId(cookie, `/books/${id}/logs`, { date: '2020-01-01', startValue: read, endValue });
    read = endValue;
    return processLevel(cookie);
  };
  // 하루에 100쪽을 넘겨 퀘스트 보상 30XP가 더해진다
  assert.deepEqual([(await processRead(569)).level, (await processRead(570)).level], [3, 4]);
  assert.deepEqual([(await processRead(43_469)).level, (await processRead(43_470)).level], [29, 30]);
  const last = await processRead(90_000);
  assert.deepEqual([last.level, last.nextXp], [30, null]);
});

test('배지는 조건을 채우면 열리고, 기록을 지워도 남는다', async () => {
  const { cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const processFinish = (body: object) =>
    processId(cookie, '/books', { ...PAPER, status: 'FINISHED', finishedOn: '2020-01-01', ...body });
  const ids = [
    await processFinish({ author: '한강', genre: 'LITERATURE', total: 499 }),
    await processFinish({ author: '한강', genre: 'LITERATURE' }),
  ];
  // 다시 읽은 책은 같은 작가의 다른 책으로 세지 않는다
  const reread = await processId(cookie, `/books/${ids[1]}/reread`, {});
  await processRequest(cookie, 'PATCH', `/books/${reread}`, { status: 'FINISHED' });
  await processFinish({ genre: 'LITERATURE' });
  assert.deepEqual(processEarned(await processLevel(cookie)), ['FIRST_FINISH']);

  await processFinish({ author: '한강', genre: 'LITERATURE', total: 500 });
  const opened = await processLevel(cookie);
  assert.deepEqual(processEarned(opened), ['FIRST_FINISH', 'THICK_BOOK', 'SAME_AUTHOR', 'LITERATURE_5']);
  assert.ok(opened.badges.filter(({ earnedAt }) => earnedAt).every(({ isSeen }) => !isSeen));

  assert.equal((await processRequest(cookie, 'PUT', '/level/seen')).status, 204);
  for (const id of ids) await processRequest(cookie, 'DELETE', `/books/${id}`);
  const kept = await processLevel(cookie);
  assert.deepEqual(processEarned(kept), processEarned(opened));
  assert.ok(kept.badges.every(({ isSeen }) => isSeen));
  assert.equal(kept.seenLevel, kept.level);
  assert.equal(kept.badges.find(({ key }) => key === 'LITERATURE_5')?.value, 3);
  assert.deepEqual(processEarned(await processLevel(otherCookie)), []);
});

test('장르 7종에서 배지를 열면 스페셜리스트가 된다', async () => {
  const { id: userId, cookie } = await processUser();
  const genres = Object.values(BookGenre);
  const processBooks = (genre: BookGenre) =>
    prisma.book.createMany({
      data: Array.from({ length: 5 }, () => ({
        userId,
        genre,
        title: '책',
        format: 'PAPER' as const,
        progressUnit: 'PAGE' as const,
        status: 'FINISHED' as const,
      })),
    });
  for (const genre of genres.slice(0, 6)) await processBooks(genre);
  assert.ok(!processEarned(await processLevel(cookie)).includes('SPECIALIST'));
  await processBooks(genres[6]);
  assert.ok(processEarned(await processLevel(cookie)).includes('SPECIALIST'));
});
