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
import { processToday, processWeekStart } from '../tasks/task-date.js';

type Habit = {
  id: string;
  title: string;
  startOn: string;
  durationDays: number | null;
  frequency: string;
  weekdays: number[];
  weeklyCount: number | null;
  intervalDays: number | null;
  dailyAmount: number | null;
  unit: string | null;
  step: number;
  doneCount: number;
  logs: { date: string; amount: number | null; isDone: boolean }[];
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

const processDays = (days: number) =>
  new Date(processToday().getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const processHabits = async (cookie: string) => (await processRequest(cookie, 'GET', '/habits')).json() as Promise<Habit[]>;

// 어제부터 주 3회 하는 습관을 바탕으로, 확인할 값만 바꾼다
const processInput = (change: object) => ({ title: '헬스', startOn: processDays(-1), frequency: 'WEEKLY', weeklyCount: 3, ...change });

const processCreate = async (cookie: string, change: object) => {
  const response = await processRequest(cookie, 'POST', '/habits', processInput(change));
  assert.equal(response.status, 201);
  return ((await response.json()) as { id: string }).id;
};

test('하루에 한 번만 세고, 오지 않은 날은 막으며, 취소하면 활동 기록도 지운다', async () => {
  const { id: userId, cookie } = await processUser();
  const id = await processCreate(cookie, { title: ' 기타 연습 ', startOn: processDays(-9) });
  const processCheck = (method: string, days: number) => processRequest(cookie, method, `/habits/${id}/logs/${processDays(days)}`);

  for (const days of [0, 0, -1]) assert.equal((await processCheck('PUT', days)).status, 204);
  const [habit] = await processHabits(cookie);
  assert.deepEqual([habit.title, habit.weeklyCount, habit.doneCount], ['기타 연습', 3, 2]);
  assert.deepEqual(habit.logs, [
    { date: processDays(-1), amount: null, isDone: true },
    { date: processDays(0), amount: null, isDone: true },
  ]);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'HABIT_LOG' } }), 2);
  assert.equal((await processCheck('PUT', 1)).status, 400);

  assert.equal((await processCheck('DELETE', 0)).status, 204);
  assert.equal((await processCheck('DELETE', 0)).status, 404);
  assert.equal((await processHabits(cookie))[0].doneCount, 1);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);

  // 습관을 지워도 이미 한 일은 남는다
  assert.equal((await processRequest(cookie, 'DELETE', `/habits/${id}`)).status, 204);
  assert.deepEqual(await processHabits(cookie), []);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);
});

test('시작일부터 지난 날도 기록하고, 습관 하나를 열면 모든 기록을 본다', async () => {
  const { cookie } = await processUser();
  const id = await processCreate(cookie, { startOn: processDays(-20), dailyAmount: 8 });
  const processSave = (days: number, amount: number) =>
    processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDays(days)}`, { amount });
  assert.equal((await processSave(-21, 8)).status, 400);
  assert.equal((await processSave(-20, 8)).status, 204);
  assert.equal((await processSave(-15, 3)).status, 204);

  const habit = (await (await processRequest(cookie, 'GET', `/habits/${id}`)).json()) as Habit;
  assert.equal(habit.doneCount, 1);
  assert.deepEqual(habit.logs, [
    { date: processDays(-20), amount: 8, isDone: true },
    { date: processDays(-15), amount: 3, isDone: false },
  ]);
  // 목록에는 이번 주와 어제의 기록만 보내지만 한 날은 모두 센다
  const [listed] = await processHabits(cookie);
  assert.deepEqual([listed.logs, listed.doneCount], [[], 1]);
});

test('빈도마다 필요한 값만 저장하고, 잘못된 값은 거절한다', async () => {
  const { cookie } = await processUser();
  const id = await processCreate(cookie, {});
  const processUpdate = (change: object) => processRequest(cookie, 'PUT', `/habits/${id}`, processInput(change));
  const processFrequency = async () => {
    const [{ frequency, weekdays, weeklyCount, intervalDays }] = await processHabits(cookie);
    return [frequency, weekdays, weeklyCount, intervalDays];
  };

  assert.equal((await processUpdate({ frequency: 'DAYS', weekdays: [5, 1, 3, 1] })).status, 204);
  assert.deepEqual(await processFrequency(), ['DAYS', [1, 3, 5], null, null]);
  assert.equal((await processUpdate({ frequency: 'INTERVAL', intervalDays: 3, weekdays: [1] })).status, 204);
  assert.deepEqual(await processFrequency(), ['INTERVAL', [], null, 3]);
  assert.equal((await processUpdate({ weeklyCount: 7 })).status, 204);
  assert.deepEqual(await processFrequency(), ['WEEKLY', [], 7, null]);

  for (const change of [
    { title: ' ' },
    { frequency: 'MONTHLY' },
    { frequency: 'DAYS' },
    { frequency: 'DAYS', weekdays: [] },
    { frequency: 'DAYS', weekdays: [0] },
    { weeklyCount: 0 },
    { weeklyCount: 8 },
    { weeklyCount: '3' },
    { frequency: 'INTERVAL', intervalDays: 1 },
    { frequency: 'INTERVAL', intervalDays: 2.5 },
    { startOn: '2026-02-30' },
    { durationDays: 0 },
    { durationDays: 3651 },
    { dailyAmount: 0 },
    { dailyAmount: '8' },
    { dailyAmount: 8, step: 0 },
    { dailyAmount: 8, unit: '열한 글자가 넘는 단위' },
  ]) {
    assert.equal((await processUpdate(change)).status, 400, JSON.stringify(change));
  }
});

test('양을 채우는 습관은 하루 목표에 닿은 날만 한 날로 센다', async () => {
  const { id: userId, cookie } = await processUser();
  const id = await processCreate(cookie, { title: '물 마시기', dailyAmount: 8, unit: '잔', step: 2 });
  const processSave = (days: number, amount?: unknown) =>
    processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDays(days)}`, { amount });

  assert.equal((await processSave(-1, 5)).status, 204);
  assert.equal((await processSave(0, 7)).status, 204);
  assert.equal((await processHabits(cookie))[0].doneCount, 0);
  assert.equal((await processSave(0, 8)).status, 204);
  const [habit] = await processHabits(cookie);
  assert.deepEqual([habit.dailyAmount, habit.unit, habit.step, habit.doneCount], [8, '잔', 2, 1]);
  assert.deepEqual(habit.logs.map(({ amount }) => amount), [5, 8]);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 2);
  for (const amount of [undefined, 0, -1, '3']) assert.equal((await processSave(0, amount)).status, 400, String(amount));
});

test('빈도와 하루 목표를 바꾸면 이번 주부터 적용하고 지난주의 결과는 그대로 둔다', async () => {
  const { cookie } = await processUser();
  const id = await processCreate(cookie, { startOn: processDays(-30), dailyAmount: 5 });
  const lastWeek = new Date(processWeekStart(processToday()).getTime() - 7 * 24 * 60 * 60 * 1000);
  await prisma.habitTarget.updateMany({ where: { habitId: id }, data: { weekStartOn: lastWeek } });
  await prisma.habitLog.create({ data: { habitId: id, date: lastWeek, amount: 5 } });
  assert.equal((await processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDays(0)}`, { amount: 5 })).status, 204);
  assert.equal((await processHabits(cookie))[0].doneCount, 2);

  for (const dailyAmount of [9, 10]) {
    const change = processInput({ startOn: processDays(-30), dailyAmount });
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${id}`, change)).status, 204);
  }
  const [habit] = await processHabits(cookie);
  assert.deepEqual([habit.dailyAmount, habit.doneCount], [10, 1]);
  assert.equal(await prisma.habitTarget.count({ where: { habitId: id } }), 2);
});

test('시작일 전과 목표 일수가 지난 뒤에는 기록할 수 없다', async () => {
  const { cookie } = await processUser();
  const processStatus = async (change: object, days: number) => {
    const id = await processCreate(cookie, change);
    return (await processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDays(days)}`)).status;
  };
  assert.equal(await processStatus({ startOn: processDays(0) }, -1), 400);
  assert.equal(await processStatus({ startOn: processDays(1) }, 0), 400);
  assert.equal(await processStatus({ startOn: processDays(-6), durationDays: 7 }, 0), 204);
  assert.equal(await processStatus({ startOn: processDays(-7), durationDays: 7 }, 0), 400);
  assert.equal(await processStatus({ startOn: processDays(-7), durationDays: 7 }, -1), 204);
});

test('다른 사람의 습관은 보거나 바꿀 수 없다', async () => {
  const { cookie } = await processUser();
  const id = await processCreate(cookie, {});
  const other = await processUser();
  assert.deepEqual(await processHabits(other.cookie), []);
  assert.equal((await processRequest(other.cookie, 'GET', `/habits/${id}`)).status, 404);
  assert.equal((await processRequest(other.cookie, 'PUT', `/habits/${id}`, processInput({ title: '바꾸기' }))).status, 404);
  assert.equal((await processRequest(other.cookie, 'PUT', `/habits/${id}/logs/${processDays(0)}`)).status, 404);
  assert.equal((await processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDays(0)}`)).status, 204);
  assert.equal((await processRequest(other.cookie, 'DELETE', `/habits/${id}/logs/${processDays(0)}`)).status, 404);
  assert.equal((await processRequest(other.cookie, 'DELETE', `/habits/${id}`)).status, 404);
  assert.equal((await processRequest('', 'GET', '/habits')).status, 401);
  assert.equal((await processHabits(cookie))[0].logs.length, 1);
});
