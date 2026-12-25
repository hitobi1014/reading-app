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
import { processNextDate, processToday } from './task-date.js';

type Task = { id: string; title: string; date: string | null; repeatRule: string | null; doneAt: string | null };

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

const processRequest = (cookie: string, method: string, path = '', body?: object) =>
  fetch(`${baseUrl}/api/tasks${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processCreate = async (cookie: string, body: object) => {
  const response = await processRequest(cookie, 'POST', '', body);
  assert.equal(response.status, 201);
  return (await response.json()) as Task;
};

const processList = async (cookie: string) => (await (await processRequest(cookie, 'GET')).json()) as Task[];

const processText = (date: Date) => date.toISOString().slice(0, 10);

const processDays = (days: number) => processText(new Date(processToday().getTime() + days * 24 * 60 * 60 * 1000));

test('제목만으로 저장되고, 끝내면 활동 기록이 생기며, 취소하면 지워진다', async () => {
  const { id: userId, cookie } = await processUser();
  const task = await processCreate(cookie, { title: ' 세탁소 들르기 ' });
  assert.equal(task.title, '세탁소 들르기');
  assert.equal(task.date, null);

  // 빠르게 두 번 눌러도 한 번만 기록된다
  const responses = await Promise.all([1, 2].map(() => processRequest(cookie, 'PUT', `/${task.id}/done`)));
  assert.deepEqual(responses.map(({ status }) => status), [204, 204]);
  const events = await prisma.activityEvent.findMany({ where: { userId } });
  assert.deepEqual(events.map(({ refId, date }) => [refId, processText(date)]), [[task.id, processDays(0)]]);
  assert.ok((await processList(cookie))[0].doneAt);

  assert.equal((await processRequest(cookie, 'DELETE', `/${task.id}/done`)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 0);
  assert.equal((await processList(cookie))[0].doneAt, null);
});

test('어제 끝낸 할 일은 목록에 없고, 끝내지 않은 지난 할 일은 날짜 그대로 남는다', async () => {
  const { cookie } = await processUser();
  const done = await processCreate(cookie, { title: '어제 끝낸 일', date: processDays(-1) });
  const late = await processCreate(cookie, { title: '밀린 일', date: processDays(-1) });
  await prisma.task.update({
    where: { id: done.id },
    data: { doneAt: new Date(new Date(`${processDays(0)}T00:00:00+09:00`).getTime() - 1) },
  });
  assert.deepEqual(await processList(cookie), [late]);
});

test('반복 할 일을 끝내면 다음 할 일이 하나 생기고, 취소하면 손대지 않은 것만 지운다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, { title: '화분 물 주기', date: processDays(0), repeatRule: 'DAILY' });
  const processNext = async () => (await processList(cookie)).filter(({ id }) => id !== task.id);

  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const [next] = await processNext();
  assert.deepEqual([next.date, next.repeatRule], [processDays(1), 'DAILY']);
  await processRequest(cookie, 'DELETE', `/${task.id}/done`);
  assert.deepEqual(await processNext(), []);

  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const [edited] = await processNext();
  await processRequest(cookie, 'PATCH', `/${edited.id}`, { date: processDays(3) });
  await processRequest(cookie, 'DELETE', `/${task.id}/done`);
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  assert.deepEqual((await processNext()).map(({ id, date }) => [id, date]), [[edited.id, processDays(3)]]);
});

test('밀린 반복 할 일을 끝내면 다음 할 일은 오늘 뒤로 생긴다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, { title: '환기', date: processDays(-5), repeatRule: 'DAILY' });
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  assert.equal((await processList(cookie)).find(({ id }) => id !== task.id)?.date, processDays(1));
});

test('반복 날짜를 계산한다', () => {
  const cases = [
    ['DAILY', '2026-12-31', '2027-01-01'],
    // 2026년 12월 25일은 금요일
    ['WEEKLY:1,5', '2026-12-25', '2026-12-28'],
    ['WEEKLY:5', '2026-12-25', '2027-01-01'],
    ['WEEKLY:7', '2026-12-25', '2026-12-27'],
    ['MONTHLY:31', '2027-01-31', '2027-02-28'],
    ['MONTHLY:31', '2027-02-28', '2027-03-31'],
    ['MONTHLY:31', '2028-01-31', '2028-02-29'],
    ['MONTHLY:25', '2026-12-25', '2027-01-25'],
    ['MONTHLY:25', '2027-01-03', '2027-01-25'],
  ];
  for (const [rule, after, expected] of cases) {
    assert.equal(processText(processNextDate(rule, new Date(after))), expected, `${rule} ${after}`);
  }
  // 서울은 UTC보다 9시간 빠르다
  assert.equal(processText(processToday(new Date('2026-12-25T15:00:00Z'))), '2026-12-26');
});

test('잘못된 값은 저장하지 않는다', async () => {
  const { cookie } = await processUser();
  for (const body of [
    {},
    { title: '  ' },
    { title: '가'.repeat(201) },
    { title: '일', date: '2026-02-30' },
    { title: '일', date: 20261225 },
    { title: '일', date: '2026-12-25', repeatRule: 'WEEKLY:8' },
    { title: '일', date: '2026-12-25', repeatRule: 'MONTHLY:32' },
    { title: '일', repeatRule: 'DAILY' },
  ]) {
    assert.equal((await processRequest(cookie, 'POST', '', body)).status, 400, JSON.stringify(body));
  }
  const task = await processCreate(cookie, { title: '일', date: processDays(0), repeatRule: 'DAILY' });
  assert.equal((await processRequest(cookie, 'PATCH', `/${task.id}`, { date: null })).status, 400);
  assert.deepEqual(await processList(cookie), [task]);
});

test('다른 사람의 할 일은 보거나 바꿀 수 없고, 삭제하면 활동 기록도 지운다', async () => {
  const { id: userId, cookie } = await processUser();
  const other = await processUser();
  const task = await processCreate(cookie, { title: '내 할 일', userId: other.id });
  await processRequest(cookie, 'PUT', `/${task.id}/done`);

  assert.deepEqual(await processList(other.cookie), []);
  for (const [method, path] of [['PATCH', ''], ['DELETE', ''], ['PUT', '/done'], ['DELETE', '/done']]) {
    assert.equal((await processRequest(other.cookie, method, `/${task.id}${path}`, {})).status, 404);
  }
  assert.equal((await processRequest('', 'GET')).status, 401);

  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);
  assert.equal((await processRequest(cookie, 'DELETE', `/${task.id}`)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 0);
});
