import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { processSetCookie } from '../auth/signed-cookie.js';
import type { Dday } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday } from '../tasks/task-date.js';
import { processDdayNews } from './dday-news.js';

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
  return (method: string, path = '', body?: object) =>
    fetch(`${baseUrl}/api/ddays${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
};

const processDay = (days: number) => new Date(processToday().getTime() + days * DAY).toISOString().slice(0, 10);

const trip = { kind: 'UPCOMING', title: '제주 여행', date: '2030-01-09' };

test('추가하고 고치고 삭제한다. 종류에 쓰지 않는 값은 비운다', async () => {
  const request = await processUser();
  const response = await request('POST', '', { ...trip, ending: 'START', isFromOne: true, hasYears: true, isPinned: true });
  assert.equal(response.status, 201);
  const { id } = (await response.json()) as { id: string };
  assert.deepEqual(await (await request('GET')).json(), [
    { id, ...trip, ending: null, isFromOne: false, hasYears: false, isPinned: true, bestDays: 0 },
  ]);

  const gym = { kind: 'SINCE', title: '헬스', date: '2023-03-07', ending: 'START', isFromOne: true };
  assert.equal((await request('PUT', `/${id}`, gym)).status, 204);
  assert.deepEqual(await (await request('GET')).json(), [{ id, ...gym, hasYears: false, isPinned: false, bestDays: 0 }]);

  assert.equal((await request('DELETE', `/${id}`)).status, 204);
  assert.equal((await request('DELETE', `/${id}`)).status, 404);
  assert.equal((await request('PUT', `/${id}`, gym)).status, 404);
  assert.equal((await request('PUT', `/${id}/pinned`, { isPinned: true })).status, 404);
});

test('올바르지 않은 값은 받지 않는다', async () => {
  const request = await processUser();
  for (const change of [
    { kind: 'ETC' },
    { title: ' ' },
    { date: '2030-02-30' },
    { isPinned: 'yes' },
    { kind: 'SINCE', date: '2026-01-01' },
    { kind: 'SINCE', date: '2026-01-01', ending: 'QUIT' },
    { kind: 'QUIT', date: processDay(1), ending: 'QUIT' },
    { kind: 'YEARLY', date: processDay(1) },
  ]) {
    assert.equal((await request('POST', '', { ...trip, ...change })).status, 400, JSON.stringify(change));
  }
});

test('홈에는 3개까지 고정하고, 지난 디데이는 세지 않는다', async () => {
  const request = await processUser();
  const processAdd = async (body: object) => ((await (await request('POST', '', body)).json()) as { id: string }).id;
  await processAdd({ ...trip, date: processDay(-1), isPinned: true });
  const pinnedId = await processAdd({ ...trip, date: processDay(0), isPinned: true });
  await processAdd({ ...trip, isPinned: true });
  await processAdd({ ...trip, isPinned: true });
  const id = await processAdd(trip);

  assert.equal((await request('POST', '', { ...trip, isPinned: true })).status, 409);
  assert.equal((await request('PUT', `/${id}/pinned`, { isPinned: true })).status, 409);
  assert.equal((await request('PUT', `/${id}`, { ...trip, isPinned: true })).status, 409);
  // 이미 고정한 것은 고정한 채로 고칠 수 있다
  assert.equal((await request('PUT', `/${pinnedId}`, { ...trip, isPinned: true })).status, 204);
  assert.equal((await request('PUT', `/${pinnedId}/pinned`, { isPinned: false })).status, 204);
  assert.equal((await request('PUT', `/${id}/pinned`, { isPinned: true })).status, 204);
});

test('다시 시작하면 새 날부터 세고, 가장 오래 지킨 날의 수를 남긴다', async () => {
  const request = await processUser();
  const smoke = { kind: 'QUIT', title: '담배', date: processDay(-63), ending: 'QUIT' };
  const { id } = (await (await request('POST', '', smoke)).json()) as { id: string };
  const processSaved = async () => {
    const [{ date, bestDays }] = (await (await request('GET')).json()) as { date: string; bestDays: number }[];
    return { date, bestDays };
  };

  assert.equal((await request('PUT', `/${id}/restart`, { date: processDay(-64) })).status, 400);
  assert.equal((await request('PUT', `/${id}/restart`, { date: processDay(1) })).status, 400);
  assert.equal((await request('PUT', `/${id}/restart`)).status, 400);
  assert.equal((await request('PUT', `/${id}/restart`, { date: processDay(-10) })).status, 204);
  assert.deepEqual(await processSaved(), { date: processDay(-10), bestDays: 53 });
  // 더 짧게 지켰으면 최고 기록은 그대로다
  assert.equal((await request('PUT', `/${id}/restart`, { date: processDay(0) })).status, 204);
  assert.deepEqual(await processSaved(), { date: processDay(0), bestDays: 53 });

  const { id: tripId } = (await (await request('POST', '', trip)).json()) as { id: string };
  assert.equal((await request('PUT', `/${tripId}/restart`, { date: processDay(0) })).status, 404);
});

test('하루 전과 당일, 100일마다와 해마다 알릴 말을 고른다', () => {
  const processNews = (change: Partial<Dday>, date: string, today: string) =>
    processDdayNews({ isFromOne: false, hasYears: false, ...change, date: new Date(date) } as Dday, new Date(today));

  assert.equal(processNews({ kind: 'UPCOMING' }, '2027-01-09', '2027-01-07'), null);
  assert.equal(processNews({ kind: 'UPCOMING' }, '2027-01-09', '2027-01-08'), '내일이에요');
  assert.equal(processNews({ kind: 'UPCOMING' }, '2027-01-09', '2027-01-09'), '드디어 오늘이에요');
  assert.equal(processNews({ kind: 'UPCOMING' }, '2027-01-09', '2027-01-10'), null);

  assert.equal(processNews({ kind: 'YEARLY', hasYears: true }, '2022-01-17', '2027-01-17'), '오늘 5주년이에요');
  assert.equal(processNews({ kind: 'YEARLY' }, '2022-01-17', '2027-01-17'), '오늘이에요');
  // 해가 바뀌는 날과 2월 29일
  assert.equal(processNews({ kind: 'YEARLY' }, '2022-01-01', '2026-12-31'), '내일이에요');
  assert.equal(processNews({ kind: 'YEARLY' }, '2024-02-29', '2027-02-28'), '오늘이에요');
  assert.equal(processNews({ kind: 'YEARLY' }, '2024-02-29', '2028-02-28'), '내일이에요');

  assert.equal(processNews({ kind: 'SINCE' }, '2023-03-07', '2027-01-05'), '오늘로 1,400일을 채웠어요');
  assert.equal(processNews({ kind: 'SINCE', isFromOne: true }, '2023-03-07', '2027-01-04'), '오늘로 1,400일을 채웠어요');
  assert.equal(processNews({ kind: 'SINCE' }, '2023-03-07', '2027-03-07'), '오늘로 4년을 채웠어요');
  assert.equal(processNews({ kind: 'SINCE' }, '2026-12-28', '2026-12-28'), null);
  assert.equal(processNews({ kind: 'QUIT' }, '2026-12-05', '2027-03-15'), '오늘로 100일을 지켰어요');
});
