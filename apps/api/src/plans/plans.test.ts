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
import { DAY, processToday, processWeekStart } from '../tasks/task-date.js';

type Week = {
  startOn: string;
  focuses: {
    id: string;
    type: string;
    title: string;
    taskCount: number;
    doneCount: number;
    habits: { title: string; target: number; count: number }[];
  }[];
  tasks: { title: string }[];
};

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

// 어느 요일에 돌려도 결과가 같도록, 모든 날이 지난 지난주로 확인한다
const lastWeek = processWeekStart(processToday()).getTime() - 7 * DAY;
const processDay = (index: number) => new Date(lastWeek + index * DAY).toISOString().slice(0, 10);
const path = `/plans/week/${processDay(0)}`;

const processWeek = async (cookie: string) => (await processRequest(cookie, 'GET', path)).json() as Promise<Week>;

const processGoal = (cookie: string, title: string) =>
  processId(cookie, '/goals', { title, startOn: processDay(-30), dueOn: processDay(60) });

test('고른 순서대로 그 주의 할 일과 습관을 센다', async () => {
  const { cookie } = await processUser();
  assert.deepEqual(await processWeek(cookie), { startOn: processDay(0), focuses: [], tasks: [] });

  const goalId = await processGoal(cookie, '벌크업');
  const processHabit = (body: object) =>
    processId(cookie, '/habits', { startOn: processDay(-7), frequency: 'WEEKLY', weeklyCount: 3, ...body });
  const gymId = await processHabit({ title: '헬스', goalId });
  const guitarId = await processHabit({ title: '기타' });
  // 그 주의 첫날과 마지막 날은 넣고, 바로 앞과 뒤의 날은 뺀다
  for (const index of [-1, 0, 6, 7]) await processId(cookie, '/tasks', { title: `${index}`, date: processDay(index), goalId });
  await processId(cookie, '/tasks', { title: '프로젝트 없음', date: processDay(2) });
  const first = (await processWeek(cookie)).tasks[0] as unknown as { id: string };
  assert.equal((await processRequest(cookie, 'PUT', `/tasks/${first.id}/done`)).status, 204);
  for (const index of [-1, 0, 6, 7]) {
    // 오지 않은 날은 기록할 수 없다
    const status = processDay(index) > processToday().toISOString().slice(0, 10) ? 400 : 204;
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${gymId}/logs/${processDay(index)}`)).status, status);
  }

  assert.equal((await processRequest(cookie, 'PUT', path, { focusIds: [guitarId, goalId] })).status, 204);
  const week = await processWeek(cookie);
  assert.deepEqual(week.tasks.map(({ title }) => title), ['0', '6', '프로젝트 없음']);
  assert.deepEqual(week.focuses, [
    { id: guitarId, type: 'HABIT', title: '기타', taskCount: 0, doneCount: 0, habits: [{ id: guitarId, title: '기타', target: 3, count: 0 }] },
    { id: goalId, type: 'GOAL', title: '벌크업', taskCount: 2, doneCount: 1, habits: [{ id: gymId, title: '헬스', target: 3, count: 2 }] },
  ]);

  // 지운 목표는 건너뛰고, 다시 고르면 바뀐다
  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${goalId}`)).status, 204);
  assert.deepEqual((await processWeek(cookie)).focuses.map(({ id }) => id), [guitarId]);
  assert.equal((await processRequest(cookie, 'PUT', path, { focusIds: [] })).status, 204);
  assert.deepEqual((await processWeek(cookie)).focuses, []);
});

test('목표는 3개까지, 내 것만 고르고 월요일이 아니면 거절한다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const ids = [];
  for (const title of ['가', '나', '다', '라']) ids.push(await processGoal(cookie, title));
  const processSave = async (focusIds: unknown, savePath = path) =>
    (await processRequest(cookie, 'PUT', savePath, { focusIds })).status;

  assert.equal(await processSave(ids.slice(0, 3)), 204);
  assert.equal(await processSave(ids), 400);
  assert.equal(await processSave([ids[0], ids[0]]), 400);
  assert.equal(await processSave([await processGoal(other.cookie, '남의 목표')]), 400);
  for (const wrong of [undefined, 'x', ['x'], [1]]) assert.equal(await processSave(wrong), 400);
  assert.equal(await processSave([], `/plans/week/${processDay(1)}`), 400);
  assert.equal(await processSave([], '/plans/week/2026-02-30'), 400);
  assert.equal((await processWeek(cookie)).focuses.length, 3);
  assert.deepEqual((await processWeek(other.cookie)).focuses, []);
  assert.equal((await processRequest('', 'GET', path)).status, 401);
});
