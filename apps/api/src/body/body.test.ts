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
    { date: processDays(0), weight: 77, muscle: null, fatMass: 15.4, fatPercent: 20, waist: null },
    { date: processDays(-1), weight: 78, muscle: null, fatMass: null, fatPercent: null, waist: null },
  ]);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'BODY_LOG' } }), 2);

  assert.equal((await processSave(1, { weight: 77 })).status, 400);
  for (const body of [{}, { weight: null }, { weight: '77' }, { weight: 0 }, { weight: 501 }, { fatPercent: 101 }, { weight: 60, fatMass: 61 }]) {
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

test('체지방량과 체지방률은 쓴 것을 그대로 두고, 나머지는 체중이 있을 때만 계산한다', async () => {
  const { cookie } = await processUser();
  const processSave = (days: number, body: object) => processRequest(cookie, 'PUT', `/body/${processDays(days)}`, body);
  for (const [days, body] of [
    [0, { weight: 77.5, fatMass: 15.4 }],
    [-1, { weight: 78, fatPercent: 20.3 }],
    [-2, { fatPercent: 21 }],
    [-3, { fatMass: 16.5 }],
  ] as const) {
    assert.equal((await processSave(days, body)).status, 204);
  }
  const processFats = async () =>
    ((await processLogs(cookie)) as { fatMass: number; fatPercent: number }[]).map(({ fatMass, fatPercent }) => [fatMass, fatPercent]);
  assert.deepEqual(await processFats(), [
    [15.4, 19.9],
    [15.8, 20.3],
    [null, 21],
    [16.5, null],
  ]);

  // 지운 기록을 되돌릴 때는 계산한 값까지 함께 온다
  assert.equal((await processSave(-1, { weight: 78, fatMass: 15.8, fatPercent: 20.3 })).status, 204);
  assert.deepEqual((await processFats())[1], [15.8, 20.3]);
});

test('체지방으로 재는 프로젝트는 어느 쪽으로 기록해도 이어지고, 목적은 체성분일 때만 남는다', async () => {
  const { cookie } = await processUser();
  const processGoal = async (body: object) => {
    const period = { title: '다이어트', startOn: processDays(-50), dueOn: processDays(50) };
    const response = await processRequest(cookie, 'POST', '/goals', { ...period, ...body });
    assert.equal(response.status, 201);
    return ((await response.json()) as { id: string }).id;
  };
  const processRead = async (id: string) =>
    (await (await processRequest(cookie, 'GET', `/goals/${id}`)).json()) as Goal & { bodyPurpose: string | null };

  const massId = await processGoal({ measure: 'FAT_MASS', startValue: 20, targetValue: 10, bodyPurpose: 'CUT' });
  const percentId = await processGoal({ measure: 'FAT_PERCENT', startValue: 25, targetValue: 15 });
  await processRequest(cookie, 'PUT', `/body/${processDays(-1)}`, { weight: 80, fatPercent: 22.5 });
  const mass = await processRead(massId);
  assert.deepEqual([mass.currentValue, mass.unit, mass.percent, mass.bodyPurpose], [18, 'kg', 20, 'CUT']);
  await processRequest(cookie, 'PUT', `/body/${processDays(0)}`, { weight: 80, fatMass: 16 });
  const percent = await processRead(percentId);
  assert.deepEqual([percent.currentValue, percent.unit, percent.percent, percent.bodyPurpose], [20, '%', 50, null]);

  // 목적을 모르는 이전 화면에서 고쳐도 목적이 남는다
  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${massId}`, { title: '감량' })).status, 204);
  assert.equal((await processRead(massId)).bodyPurpose, 'CUT');
  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${massId}`, { bodyPurpose: 'KETO' })).status, 400);
  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${massId}`, { measure: 'NUMBER', unit: '점' })).status, 204);
  assert.equal((await processRead(massId)).bodyPurpose, null);
});
