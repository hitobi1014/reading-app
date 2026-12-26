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
import { processToday } from '../tasks/task-date.js';

type Goal = { currentValue: number; unit: string; percent: number; pace: string };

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

const processDays = (days: number) =>
  new Date(processToday().getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const processLogs = async (cookie: string) => (await processRequest(cookie, 'GET', '/body')).json();

test('재 본 수치만 하루에 하나씩 남기고, 다시 적으면 그날의 수치를 바꾼다', async () => {
  const { id: userId, cookie } = await processUser();
  const processSave = (days: number, body: object) => processRequest(cookie, 'PUT', `/body/${processDays(days)}`, body);

  assert.equal((await processSave(-1, { weight: 78 })).status, 204);
  assert.equal((await processSave(0, { weight: 77.456, muscle: 35, fatPercent: 20, waist: 84 })).status, 204);
  assert.equal((await processSave(0, { weight: 77, fatPercent: 20 })).status, 204);
  assert.deepEqual(await processLogs(cookie), [
    { date: processDays(0), weight: 77, muscle: null, fatPercent: 20, waist: null },
    { date: processDays(-1), weight: 78, muscle: null, fatPercent: null, waist: null },
  ]);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'BODY_LOG' } }), 2);

  assert.equal((await processSave(1, { weight: 77 })).status, 400);
  for (const body of [{}, { weight: null }, { weight: '77' }, { weight: 0 }, { weight: 501 }, { fatPercent: 101 }]) {
    assert.equal((await processSave(0, body)).status, 400, JSON.stringify(body));
  }

  // 다른 사람의 기록은 보이지도, 지워지지도 않는다
  const other = await processUser();
  assert.deepEqual(await processLogs(other.cookie), []);
  assert.equal((await processRequest(other.cookie, 'DELETE', `/body/${processDays(0)}`)).status, 404);
  assert.equal((await processRequest('', 'GET', '/body')).status, 401);

  assert.equal((await processRequest(cookie, 'DELETE', `/body/${processDays(0)}`)).status, 204);
  assert.equal((await processLogs(cookie)).length, 1);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);
});

test('프로젝트는 고른 수치를 마지막으로 잰 값으로 진행률을 재고, 여러 프로젝트가 같은 기록을 쓴다', async () => {
  const { cookie } = await processUser();
  const processGoal = async (measure: string, startValue: number, targetValue: number) => {
    const body = { title: measure, startOn: processDays(-50), dueOn: processDays(50), measure, unit: '원', startValue, targetValue };
    const response = await processRequest(cookie, 'POST', '/goals', body);
    assert.equal(response.status, 201);
    const { id } = (await response.json()) as { id: string };
    return async () => (await (await processRequest(cookie, 'GET', `/goals/${id}`)).json()) as Goal;
  };
  const processWeight = await processGoal('WEIGHT', 80, 72);
  const processMuscle = await processGoal('MUSCLE', 33, 37);

  const empty = await processWeight();
  assert.deepEqual([empty.currentValue, empty.unit, empty.percent, empty.pace], [80, 'kg', 0, 'STOPPED']);

  await processRequest(cookie, 'PUT', `/body/${processDays(-20)}`, { weight: 78, muscle: 35 });
  await processRequest(cookie, 'PUT', `/body/${processDays(0)}`, { weight: 77 });
  const weight = await processWeight();
  assert.deepEqual([weight.currentValue, weight.percent, weight.pace], [77, 38, 'LATE']);
  // 골격근량은 20일 전에 재고 다시 재지 않았다
  const muscle = await processMuscle();
  assert.deepEqual([muscle.currentValue, muscle.percent, muscle.pace], [35, 50, 'STOPPED']);
});
