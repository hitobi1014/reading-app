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
import { processProgress } from './goal-progress.js';

type Task = { id: string; title: string; goal: { id: string; title: string } | null };
type Goal = {
  id: string;
  title: string;
  status: string;
  dueOn: string;
  taskCount: number;
  doneCount: number;
  percent: number | null;
  elapsedPercent: number;
  pace: string | null;
  tasks: Task[];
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

const processCreate = async <T>(cookie: string, path: string, body: object) => {
  const response = await processRequest(cookie, 'POST', path, body);
  assert.equal(response.status, 201);
  return (await response.json()) as T;
};

const processGoal = async (cookie: string, id: string) =>
  (await (await processRequest(cookie, 'GET', `/goals/${id}`)).json()) as Goal;

const processDays = (days: number) =>
  new Date(processToday().getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

test('기획서의 예시와 경계에서 진행률과 판단이 맞다', () => {
  const start = new Date('2026-10-01');
  const processDay = (days: number) => new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
  // [전체 기간, 지난 날, 진행률, 마지막 활동일, 진행률 표시, 판단]
  const cases: [number, number, number | null, number | null, number | null, string | null][] = [
    // 이직 준비 60%, 다이어트 38%
    [100, 70, 12 / 20, 69, 60, 'ON_TRACK'],
    [100, 50, (77 - 80) / (72 - 80), 49, 38, 'LATE'],
    [100, 6, 0, null, 0, 'EARLY'],
    [100, 7, 0, null, 0, 'ON_TRACK'],
    [100, 13, 0, null, 0, 'LATE'],
    [100, 14, 0, null, 0, 'STOPPED'],
    [100, 50, 0.9, 36, 90, 'STOPPED'],
    [100, 50, 0.4, 37, 40, 'ON_TRACK'],
    [100, 50, 0.39, 49, 39, 'LATE'],
    [100, 50, 0.25, 49, 25, 'LATE'],
    [100, 50, 0.24, 49, 24, 'VERY_LATE'],
    [100, 100, 0.95, 99, 95, 'ON_TRACK'],
    [100, 101, 1, 99, 100, 'OVERDUE'],
    [100, 50, null, 49, null, null],
    // 0%보다 작거나 100%보다 크게 보이지 않는다
    [100, 50, -0.5, 49, 0, 'VERY_LATE'],
    [100, 50, 1.2, 49, 100, 'ON_TRACK'],
    [100, -3, 0, null, 0, 'EARLY'],
  ];
  for (const [length, elapsed, ratio, activity, percent, pace] of cases) {
    const goal = { status: 'ACTIVE' as const, startOn: start, dueOn: processDay(length) };
    const result = processProgress(goal, ratio, activity === null ? null : processDay(activity), processDay(elapsed));
    assert.deepEqual([result.percent, result.pace], [percent, pace], `${elapsed}일, ${ratio}`);
    assert.equal(processProgress({ ...goal, status: 'PAUSED' }, ratio, null, processDay(elapsed)).pace, null);
  }
});

test('연결한 할 일로 진행률을 재고, 반복 할 일은 보여 주기만 한다', async () => {
  const { id: userId, cookie } = await processUser();
  const { id } = await processCreate<Goal>(cookie, '/goals', { title: ' 이직 준비 ', startOn: processDays(-70), dueOn: processDays(30) });
  const empty = await processGoal(cookie, id);
  assert.deepEqual([empty.title, empty.percent, empty.pace], ['이직 준비', null, 'STOPPED']);

  const tasks = [];
  for (let index = 0; index < 5; index++) {
    tasks.push(await processCreate<Task>(cookie, '/tasks', { title: `할 일 ${index}`, goalId: id }));
  }
  assert.deepEqual(tasks[0].goal, { id, title: '이직 준비' });
  const repeat = await processCreate<Task>(cookie, '/tasks', { title: '공고 보기', goalId: id, date: processDays(0), repeatRule: 'DAILY' });
  for (const task of [...tasks.slice(0, 3), repeat]) await processRequest(cookie, 'PUT', `/tasks/${task.id}/done`);

  const goal = await processGoal(cookie, id);
  assert.deepEqual([goal.doneCount, goal.taskCount, goal.percent, goal.elapsedPercent, goal.pace], [3, 5, 60, 70, 'ON_TRACK']);
  // 반복으로 생긴 다음 할 일도 같은 프로젝트에 연결된다
  assert.equal(goal.tasks.filter(({ title }) => title === '공고 보기').length, 2);
  assert.equal(await prisma.activityEvent.count({ where: { userId, goalId: id } }), 4);
  const list = (await (await processRequest(cookie, 'GET', '/goals')).json()) as Goal[];
  assert.deepEqual(list.map(({ id, percent }) => [id, percent]), [[id, 60]]);
});

test('끝낸 할 일을 다른 프로젝트로 옮기면 활동 기록도 옮겨진다', async () => {
  const { id: userId, cookie } = await processUser();
  const input = { startOn: processDays(-1), dueOn: processDays(30) };
  const from = await processCreate<Goal>(cookie, '/goals', { ...input, title: '이직' });
  const to = await processCreate<Goal>(cookie, '/goals', { ...input, title: '이사' });
  const task = await processCreate<Task>(cookie, '/tasks', { title: '서류 떼기', goalId: from.id });
  await processRequest(cookie, 'PUT', `/tasks/${task.id}/done`);

  const processEventGoal = async () => (await prisma.activityEvent.findMany({ where: { userId } })).map(({ goalId }) => goalId);
  await processRequest(cookie, 'PATCH', `/tasks/${task.id}`, { title: '서류 두 장 떼기' });
  assert.deepEqual(await processEventGoal(), [from.id]);
  await processRequest(cookie, 'PATCH', `/tasks/${task.id}`, { goalId: to.id });
  assert.deepEqual(await processEventGoal(), [to.id]);
  assert.equal((await processGoal(cookie, from.id)).taskCount, 0);
  await processRequest(cookie, 'PATCH', `/tasks/${task.id}`, { goalId: null });
  assert.deepEqual(await processEventGoal(), [null]);
});

test('프로젝트를 삭제하면 할 일은 연결만 풀리고 활동 기록은 남는다', async () => {
  const { id: userId, cookie } = await processUser();
  const { id } = await processCreate<Goal>(cookie, '/goals', { title: '이사', startOn: processDays(0), dueOn: processDays(30) });
  const task = await processCreate<Task>(cookie, '/tasks', { title: '짐 싸기', goalId: id });
  await processRequest(cookie, 'PUT', `/tasks/${task.id}/done`);

  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${id}`)).status, 204);
  assert.equal((await processRequest(cookie, 'GET', `/goals/${id}`)).status, 404);
  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${id}`)).status, 404);
  const [left] = (await (await processRequest(cookie, 'GET', '/tasks')).json()) as Task[];
  assert.deepEqual([left.id, left.goal], [task.id, null]);
  assert.equal(await prisma.activityEvent.count({ where: { userId, goalId: id } }), 1);
});

test('고친 값만 바뀌고, 잘못된 값은 거절한다', async () => {
  const { cookie } = await processUser();
  const input = { title: '운전면허', startOn: processDays(-10), dueOn: processDays(30) };
  const { id } = await processCreate<Goal>(cookie, '/goals', input);
  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${id}`, { status: 'PAUSED' })).status, 204);
  const goal = await processGoal(cookie, id);
  assert.deepEqual([goal.title, goal.status, goal.dueOn, goal.pace], ['운전면허', 'PAUSED', input.dueOn, null]);

  for (const body of [
    { title: ' ' },
    { title: '가'.repeat(101) },
    { memo: '가'.repeat(5001) },
    { status: 'LATE' },
    { dueOn: input.startOn },
    { dueOn: null },
    { startOn: '2026-02-30' },
  ]) {
    assert.equal((await processRequest(cookie, 'PATCH', `/goals/${id}`, body)).status, 400, JSON.stringify(body));
    assert.equal((await processRequest(cookie, 'POST', '/goals', { ...input, ...body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await processRequest(cookie, 'POST', '/goals', { title: '기간 없음' })).status, 400);
});

test('다른 사람의 프로젝트는 볼 수도, 바꿀 수도, 할 일을 연결할 수도 없다', async () => {
  const owner = await processUser();
  const other = await processUser();
  const { id } = await processCreate<Goal>(owner.cookie, '/goals', { title: '이직', startOn: processDays(0), dueOn: processDays(30) });

  assert.deepEqual(await (await processRequest(other.cookie, 'GET', '/goals')).json(), []);
  assert.equal((await processRequest(other.cookie, 'GET', `/goals/${id}`)).status, 404);
  assert.equal((await processRequest(other.cookie, 'PATCH', `/goals/${id}`, { title: '바꿈' })).status, 404);
  assert.equal((await processRequest(other.cookie, 'DELETE', `/goals/${id}`)).status, 404);
  const task = await processCreate<Task>(other.cookie, '/tasks', { title: '내 일' });
  for (const goalId of [id, randomUUID(), 'x', 1]) {
    assert.equal((await processRequest(other.cookie, 'POST', '/tasks', { title: '연결', goalId })).status, 400);
    assert.equal((await processRequest(other.cookie, 'PATCH', `/tasks/${task.id}`, { goalId })).status, 400);
  }
  assert.equal((await processRequest('', 'GET', '/goals')).status, 401);
  assert.equal((await processGoal(owner.cookie, id)).title, '이직');
});
