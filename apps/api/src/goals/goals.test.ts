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
import { processNumberQuota, processProgress } from './goal-progress.js';

type Task = {
  id: string;
  title: string;
  goal: { id: string; title: string; parent: { title: string } | null } | null;
  milestone: { id: string; title: string } | null;
};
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
  measure: string;
  parent: { id: string; title: string } | null;
  children: Goal[];
  tasks: Task[];
  milestones: { id: string; title: string; dueOn: string }[];
  currentValue: number | null;
  quota: { amount: number; days: number } | null;
  logs: { date: string; value: number }[];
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

test('목표일까지 할 분량을 남은 날로 나누고, 줄이는 목표와 소수도 센다', () => {
  const today = new Date('2026-12-30');
  const processQuota = (startValue: number, targetValue: number, before: number, current: number, dueDays: number, startDays = -20, status = 'ACTIVE') => {
    const processDay = (days: number) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
    const goal = { status: status as 'ACTIVE', startOn: processDay(startDays), dueOn: processDay(dueDays), startValue, targetValue };
    return processNumberQuota(goal, before, current, today);
  };

  // 남은 300을 오늘과 목표일까지 넣어 25일에 나눈다. 오늘 기록해도 그대로다
  assert.deepEqual(processQuota(0, 400, 100, 100, 24), { amount: 12, days: 1 });
  assert.deepEqual(processQuota(0, 400, 100, 150, 24), { amount: 12, days: 1 });
  assert.deepEqual(processQuota(0, 30, 15, 15, 9), { amount: 2, days: 1 });
  // 80kg에서 72kg으로, 1보다 적게 남으면 남은 만큼만
  assert.deepEqual(processQuota(80, 72, 78, 78, 71), { amount: 1, days: 12 });
  assert.deepEqual(processQuota(80, 72, 72.3, 72.3, 9), { amount: 0.3, days: 10 });
  // 소수 계산의 오차로 하루치가 늘지 않는다
  assert.deepEqual(processQuota(0, 30.3, 0.3, 0.3, 9), { amount: 3, days: 1 });
  // 시작 전이면 시작일부터 나눈다
  assert.deepEqual(processQuota(0, 100, 0, 0, 19, 10), { amount: 10, days: 1 });
  // 어제 목표를 넘겼다가 오늘 되돌아왔다
  assert.deepEqual(processQuota(80, 72, 71, 73, 9), { amount: 1, days: 10 });
  // 다 했거나 목표일이 지났거나 쉬는 중이면 없다
  assert.equal(processQuota(0, 100, 50, 100, 9), null);
  assert.equal(processQuota(80, 72, 73, 71, 9), null);
  assert.equal(processQuota(0, 100, 50, 50, -1), null);
  assert.equal(processQuota(0, 100, 50, 50, 9, -20, 'PAUSED'), null);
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
  assert.deepEqual(tasks[0].goal, { id, title: '이직 준비', parent: null });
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

test('숫자로 재는 프로젝트는 가장 최근 날짜의 값으로 진행률을 잰다', async () => {
  const { id: userId, cookie } = await processUser();
  const { id } = await processCreate<Goal>(cookie, '/goals', {
    title: '다이어트',
    startOn: processDays(-50),
    dueOn: processDays(50),
    measure: 'NUMBER',
    unit: 'kg',
    startValue: 80,
    targetValue: 72,
  });
  const processSave = (days: number, value: unknown) =>
    processRequest(cookie, 'PUT', `/goals/${id}/logs/${processDays(days)}`, { value });

  // 할 일을 연결해도 진행률에는 넣지 않는다
  await processCreate<Task>(cookie, '/tasks', { title: '체중계 사기', goalId: id });
  const empty = await processGoal(cookie, id);
  assert.deepEqual([empty.currentValue, empty.percent, empty.pace], [80, 0, 'STOPPED']);

  // 같은 날 다시 기록하면 그날의 값만 바뀐다
  assert.equal((await processSave(0, 78)).status, 204);
  assert.equal((await processSave(0, 77)).status, 204);
  assert.equal((await processSave(-7, 79.456)).status, 204);
  const goal = await processGoal(cookie, id);
  assert.deepEqual([goal.currentValue, goal.percent, goal.elapsedPercent, goal.pace], [77, 38, 50, 'LATE']);
  // 오늘의 77이 아니라 지난주의 79.46에서 72까지 7.46을 51일에 나눈다
  assert.deepEqual(goal.quota, { amount: 1, days: 6 });
  assert.deepEqual(goal.logs, [{ date: processDays(0), value: 77 }, { date: processDays(-7), value: 79.46 }]);
  assert.equal(await prisma.activityEvent.count({ where: { userId, type: 'GOAL_LOG', goalId: id } }), 2);

  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${id}/logs/${processDays(0)}`)).status, 204);
  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${id}/logs/${processDays(0)}`)).status, 404);
  assert.equal((await processGoal(cookie, id)).currentValue, 79.46);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);

  assert.equal((await processSave(1, 77)).status, 400);
  for (const value of ['77', null, undefined, 1e10]) assert.equal((await processSave(0, value)).status, 400);
  assert.equal((await processRequest(cookie, 'PUT', `/goals/${id}/logs/2026-02-30`, { value: 77 })).status, 400);

  const other = await processUser();
  const path = `/goals/${id}/logs/${processDays(-7)}`;
  assert.equal((await processRequest(other.cookie, 'PUT', path, { value: 1 })).status, 404);
  assert.equal((await processRequest(other.cookie, 'DELETE', path)).status, 404);
});

test('재는 방식에 맞는 값만 받는다', async () => {
  const { cookie } = await processUser();
  const input = { title: '저축', startOn: processDays(0), dueOn: processDays(30) };
  const number = { ...input, measure: 'NUMBER', startValue: 0, targetValue: 100 };
  for (const body of [
    { ...input, measure: 'TIME' },
    { ...input, measure: 'WEIGHT' },
    { ...input, measure: 'NUMBER' },
    { ...number, targetValue: 0 },
    { ...number, startValue: '0' },
    { ...number, unit: '가'.repeat(11) },
  ]) {
    assert.equal((await processRequest(cookie, 'POST', '/goals', body)).status, 400, JSON.stringify(body));
  }

  const { id } = await processCreate<Goal>(cookie, '/goals', input);
  const path = `/goals/${id}/logs/${processDays(0)}`;
  assert.equal((await processRequest(cookie, 'PUT', path, { value: 1 })).status, 400);
  // 방식을 바꾸면 기록할 수 있고, 다른 값만 고칠 때는 방식이 그대로 남는다
  await processRequest(cookie, 'PATCH', `/goals/${id}`, { measure: 'NUMBER', unit: '만원', startValue: 0, targetValue: 100 });
  assert.equal((await processRequest(cookie, 'PUT', path, { value: 25 })).status, 204);
  await processRequest(cookie, 'PATCH', `/goals/${id}`, { title: '여행 자금' });
  assert.equal((await processGoal(cookie, id)).percent, 25);
});

test('할 일을 중간 목표에 묶고, 중간 목표를 지워도 할 일은 프로젝트에 남는다', async () => {
  const { cookie } = await processUser();
  const period = { startOn: processDays(-10), dueOn: processDays(30) };
  const { id } = await processCreate<Goal>(cookie, '/goals', { title: '이직 준비', ...period });
  const other = await processCreate<Goal>(cookie, '/goals', { title: '이사', ...period });
  const path = `/goals/${id}/milestones`;
  const interview = await processCreate<{ id: string }>(cookie, path, { title: '면접', dueOn: processDays(30) });
  const resume = await processCreate<{ id: string }>(cookie, path, { title: ' 이력서 ', dueOn: processDays(5) });
  assert.deepEqual((await processGoal(cookie, id)).milestones, [
    { id: resume.id, title: '이력서', dueOn: processDays(5) },
    { id: interview.id, title: '면접', dueOn: processDays(30) },
  ]);

  const task = await processCreate<Task>(cookie, '/tasks', {
    title: '초안 쓰기',
    goalId: id,
    milestoneId: resume.id,
    date: processDays(0),
    repeatRule: 'DAILY',
  });
  assert.deepEqual(task.milestone, { id: resume.id, title: '이력서' });
  // 반복으로 생긴 다음 할 일도 같은 중간 목표에 묶인다
  await processRequest(cookie, 'PUT', `/tasks/${task.id}/done`);
  assert.deepEqual((await processGoal(cookie, id)).tasks.map(({ milestone }) => milestone?.id), [resume.id, resume.id]);

  const processPatch = async (body: object) => {
    const response = await processRequest(cookie, 'PATCH', `/tasks/${task.id}`, body);
    assert.equal(response.status, 200);
    return (await response.json()) as Task;
  };
  // 중간 목표를 모르는 전 화면이 프로젝트만 보내도 그대로 남는다
  assert.equal((await processPatch({ title: '초안', goalId: id })).milestone?.id, resume.id);
  assert.equal((await processPatch({ goalId: other.id })).milestone, null);
  await processPatch({ goalId: id, milestoneId: resume.id });

  assert.equal((await processRequest(cookie, 'DELETE', `${path}/${resume.id}`)).status, 204);
  const goal = await processGoal(cookie, id);
  assert.deepEqual([goal.milestones.length, goal.tasks.length, goal.tasks[0].milestone], [1, 2, null]);
});

test('중간 목표의 잘못된 값과 다른 프로젝트나 다른 사람의 것은 거절한다', async () => {
  const { cookie } = await processUser();
  const period = { startOn: processDays(0), dueOn: processDays(30) };
  const { id } = await processCreate<Goal>(cookie, '/goals', { title: '이직 준비', ...period });
  const other = await processCreate<Goal>(cookie, '/goals', { title: '이사', ...period });
  const path = `/goals/${id}/milestones`;
  for (const body of [{ title: ' ', dueOn: processDays(5) }, { title: '면접' }, { title: '면접', dueOn: processDays(31) }]) {
    assert.equal((await processRequest(cookie, 'POST', path, body)).status, 400, JSON.stringify(body));
  }
  const milestone = await processCreate<{ id: string }>(cookie, path, { title: '면접', dueOn: processDays(5) });
  assert.equal((await processRequest(cookie, 'PATCH', `${path}/${milestone.id}`, { dueOn: processDays(-1) })).status, 400);
  assert.equal((await processRequest(cookie, 'PATCH', `${path}/${milestone.id}`, { title: '최종 면접' })).status, 204);
  assert.deepEqual((await processGoal(cookie, id)).milestones[0].title, '최종 면접');

  for (const body of [{ goalId: other.id, milestoneId: milestone.id }, { milestoneId: milestone.id }, { goalId: id, milestoneId: 'x' }]) {
    assert.equal((await processRequest(cookie, 'POST', '/tasks', { title: '연습', ...body })).status, 400, JSON.stringify(body));
  }
  const wrongPath = `/goals/${other.id}/milestones/${milestone.id}`;
  assert.equal((await processRequest(cookie, 'DELETE', wrongPath)).status, 404);

  const stranger = await processUser();
  const body = { title: '침입', dueOn: processDays(5) };
  assert.equal((await processRequest(stranger.cookie, 'POST', path, body)).status, 404);
  assert.equal((await processRequest(stranger.cookie, 'PATCH', `${path}/${milestone.id}`, body)).status, 404);
  assert.equal((await processRequest(stranger.cookie, 'DELETE', `${path}/${milestone.id}`)).status, 404);
});

test('하위 프로젝트의 평균으로 진행률을 재고, 하위에서 한 일은 상위의 활동으로 센다', async () => {
  const { id: userId, cookie } = await processUser();
  const period = { startOn: processDays(-40), dueOn: processDays(60) };
  const parent = await processCreate<{ id: string }>(cookie, '/goals', { title: '졸업', ...period, measure: 'SUBGOALS' });
  assert.equal((await processGoal(cookie, parent.id)).percent, null);
  assert.equal((await processGoal(cookie, parent.id)).pace, 'STOPPED');

  const processChild = async (title: string, body = {}) =>
    (await processCreate<{ id: string }>(cookie, '/goals', { title, ...period, parentId: parent.id, ...body })).id;
  await processChild('3-1학기', { status: 'DONE' });
  const childId = await processChild('3-2학기');
  await processChild('4-1학기', { startOn: processDays(10) });
  await processChild('그만둔 학기', { status: 'DROPPED' });
  for (const title of ['과제', '시험']) {
    const task = await processCreate<{ id: string }>(cookie, '/tasks', { title, goalId: childId });
    if (title === '과제') await processRequest(cookie, 'PUT', `/tasks/${task.id}/done`);
  }

  // (100 + 50 + 0) / 3
  const goal = await processGoal(cookie, parent.id);
  assert.equal(goal.percent, 50);
  assert.equal(goal.pace, 'ON_TRACK');
  assert.equal(goal.taskCount, 0);
  assert.deepEqual(goal.children.map(({ title, percent }) => [title, percent]).sort(), [
    ['3-1학기', null],
    ['3-2학기', 50],
    ['4-1학기', null],
    ['그만둔 학기', null],
  ]);
  const list = (await (await processRequest(cookie, 'GET', '/goals')).json()) as Goal[];
  assert.equal(list.find(({ id }) => id === parent.id)?.percent, 50);
  assert.deepEqual(list.find(({ id }) => id === childId)?.parent, { id: parent.id, title: '졸업', ...period });

  // 월간 플랜의 지금 진행률이 프로젝트 화면과 같고, 이름에 상위가 함께 나온다
  const month = `${processDays(0).slice(0, 7)}-01`;
  const plan = (await (await processRequest(cookie, 'GET', `/plans/month/${month}`)).json()) as {
    progresses: { id: string; title: string; from: number | null; to: number | null }[];
  };
  const progress = plan.progresses.find(({ id }) => id === parent.id);
  assert.equal(progress?.from, 0);
  assert.equal(progress?.to, 50);
  assert.equal(plan.progresses.find(({ id }) => id === childId)?.title, '졸업 › 3-2학기');

  // 할 일로 재는 상위는 하위의 할 일을 진행률에 넣지 않지만 멈춤도 아니다
  await processRequest(cookie, 'PATCH', `/goals/${parent.id}`, { measure: 'TASKS' });
  const byTasks = await processGoal(cookie, parent.id);
  assert.equal(byTasks.percent, null);
  assert.equal(byTasks.pace, null);

  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${parent.id}`)).status, 204);
  assert.equal(await prisma.goal.count({ where: { userId, parentId: null } }), 4);
  assert.equal((await processGoal(cookie, childId)).parent, null);
});

test('연결한 공부의 평균으로 진행률을 재고, 하위 프로젝트에도 연결할 수 있다', async () => {
  const { cookie } = await processUser();
  const period = { startOn: processDays(-40), dueOn: processDays(60) };
  const processId = async (path: string, body: object) => (await processCreate<{ id: string }>(cookie, path, body)).id;
  const parentId = await processId('/goals', { title: '졸업', ...period, measure: 'SUBGOALS' });
  const goalId = await processId('/goals', { title: '3-1학기', ...period, parentId, measure: 'STUDIES' });
  const processStudy = (title: string, body = {}) =>
    processId('/studies', { title, type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터', total: 10, goalId, ...body });
  assert.equal((await processGoal(cookie, goalId)).percent, null);

  const studyId = await processStudy('자료구조', { startOn: processDays(-5) });
  await processId(`/studies/${studyId}/logs`, { date: processDays(-1), startValue: 1, endValue: 5 });
  // 끝낸 공부는 다 채우지 않았어도 100%이고, 그만둔 것과 전체 분량이 없는 것은 뺀다
  await processStudy('운영체제', { status: 'DONE' });
  await processStudy('네트워크', { status: 'PLANNED' });
  await processStudy('그만둔 과목', { status: 'DROPPED' });
  await processStudy('OPIC 말하기', { total: null });

  const goal = (await processGoal(cookie, goalId)) as Goal & { studyCount: number; doneStudyCount: number };
  assert.deepEqual([goal.percent, goal.studyCount, goal.doneStudyCount], [50, 4, 1]);
  assert.equal((await processGoal(cookie, parentId)).percent, 50);

  const month = `${processDays(0).slice(0, 7)}-01`;
  const plan = (await (await processRequest(cookie, 'GET', `/plans/month/${month}`)).json()) as {
    progresses: { id: string; to: number | null }[];
  };
  assert.equal(plan.progresses.find(({ id }) => id === goalId)?.to, 50);

  // 할 일로 재면 공부를 진행률에 넣지 않는다
  await processRequest(cookie, 'PATCH', `/goals/${goalId}`, { measure: 'TASKS' });
  assert.equal((await processGoal(cookie, goalId)).percent, null);
});

test('한 단계만 나누고, 연결은 바꾸거나 풀 수 있다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const period = { startOn: processDays(0), dueOn: processDays(60) };
  const processNew = async (title: string, body = {}, owner = cookie) =>
    (await processCreate<{ id: string }>(owner, '/goals', { title, ...period, ...body })).id;
  const parentId = await processNew('졸업');
  const childId = await processNew('3-1학기', { parentId });
  const looseId = await processNew('이직');
  const otherId = await processNew('남의 프로젝트', {}, other.cookie);

  const rejected: [string, string | number][] = [
    [looseId, childId],
    [parentId, looseId],
    [looseId, looseId],
    [looseId, otherId],
    [looseId, randomUUID()],
    [looseId, 'abc'],
    [looseId, 1],
  ];
  for (const [id, value] of rejected)
    assert.equal((await processRequest(cookie, 'PATCH', `/goals/${id}`, { parentId: value })).status, 400, `${id} ${value}`);
  for (const value of [childId, otherId])
    assert.equal((await processRequest(cookie, 'POST', '/goals', { title: '새것', ...period, parentId: value })).status, 400);

  // 상위를 보내지 않으면 연결이 남는다
  await processRequest(cookie, 'PATCH', `/goals/${childId}`, { title: '3-2학기' });
  assert.equal((await processGoal(cookie, childId)).parent?.id, parentId);
  // 하위가 되면 하위 프로젝트로 잴 수 없어 할 일로 잰다
  await processRequest(cookie, 'PATCH', `/goals/${looseId}`, { measure: 'SUBGOALS' });
  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${looseId}`, { parentId })).status, 204);
  assert.equal((await processGoal(cookie, looseId)).measure, 'TASKS');

  assert.equal((await processRequest(cookie, 'PATCH', `/goals/${childId}`, { parentId: null })).status, 204);
  assert.equal((await processGoal(cookie, childId)).parent, null);
  assert.deepEqual((await processGoal(cookie, parentId)).children.map(({ id }) => id), [looseId]);

  const { goal } = await processCreate<Task>(cookie, '/tasks', { title: '이력서', goalId: looseId });
  assert.deepEqual(goal, { id: looseId, title: '이직', parent: { title: '졸업' } });
  const search = (await (await processRequest(cookie, 'GET', `/search?q=${encodeURIComponent('이직')}`)).json()) as { goals: object[] };
  assert.deepEqual(search.goals, [{ id: looseId, title: '졸업 › 이직' }]);
});
