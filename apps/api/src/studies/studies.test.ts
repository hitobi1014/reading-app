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
import { processSchedule } from './study-progress.js';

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
  const request = (method: string, path: string, body?: object) =>
    fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  return {
    userId: user.id,
    request,
    create: async (path: string, body: object) => {
      const response = await request('POST', path, body);
      assert.equal(response.status, 201, await response.clone().text());
      return ((await response.json()) as { id: string }).id;
    },
    getStudy: async (id: string) => (await request('GET', `/studies/${id}`)).json(),
  };
};

const processDay = (days: number) => new Date(processToday().getTime() + days * DAY).toISOString().slice(0, 10);
const TEXTBOOK = { title: '이펙티브 타입스크립트', type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터', total: 8 };

test('교재는 YES24의 정보와 함께, 어학은 전체 분량 없이 등록하고 서재에는 넣지 않는다', async () => {
  const { request, create, getStudy } = await processUser();
  const goalId = await create('/goals', { title: '이직', startOn: processDay(-10), dueOn: processDay(30) });
  const id = await create('/studies', {
    ...TEXTBOOK,
    title: ' 이펙티브 타입스크립트 ',
    startOn: processDay(-3),
    dueOn: processDay(20),
    author: '댄 밴더캄',
    isbn13: '9788966263134',
    coverUrl: 'https://image.yes24.com/goods/1/L',
    materialUrl: 'https://www.yes24.com/product/goods/1',
    noteUrl: 'https://github.com/example/study',
    goalId,
  });
  assert.deepEqual(await getStudy(id), {
    id,
    ...TEXTBOOK,
    startOn: processDay(-3),
    dueOn: processDay(20),
    doneOn: null,
    author: '댄 밴더캄',
    isbn13: '9788966263134',
    coverUrl: 'https://image.yes24.com/goods/1/L',
    materialUrl: 'https://www.yes24.com/product/goods/1',
    noteUrl: 'https://github.com/example/study',
    goal: { id: goalId, title: '이직', parent: null },
    doneCount: 0,
    position: 0,
    percent: 0,
    dayCount: 0,
    lastLogOn: null,
    sortOrder: null,
    pace: 'EARLY',
    quota: { amount: 1, days: 2 },
    logs: [],
  });

  const opicId = await create('/studies', { title: 'OPIC 말하기', type: 'ETC', status: 'ACTIVE', unit: '회' });
  const opic = await getStudy(opicId);
  assert.deepEqual([opic.total, opic.percent, opic.startOn, opic.dueOn, opic.goal], [null, null, processDay(0), null, null]);

  const studies = (await (await request('GET', '/studies')).json()) as { id: string }[];
  assert.deepEqual(studies.map((study) => study.id), [id, opicId]);
  assert.deepEqual(await (await request('GET', '/books')).json(), []);

  // 프로젝트를 지워도 공부는 남는다
  assert.equal((await request('DELETE', `/goals/${goalId}`)).status, 204);
  assert.equal((await getStudy(id)).goal, null);
});

test('상태를 바꾸면 시작일과 끝낸 날을 맞춘다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, status: 'PLANNED', startOn: processDay(-3), dueOn: processDay(20) });
  const processDates = async () => {
    const { status, startOn, dueOn, doneOn } = await getStudy(id);
    return [status, startOn, dueOn, doneOn];
  };
  const update = async (body: object) => assert.equal((await request('PATCH', `/studies/${id}`, body)).status, 204);

  assert.deepEqual(await processDates(), ['PLANNED', null, processDay(20), null]);
  await update({ status: 'ACTIVE' });
  assert.deepEqual(await processDates(), ['ACTIVE', processDay(0), processDay(20), null]);
  await update({ startOn: processDay(-5) });
  await update({ status: 'PAUSED' });
  assert.deepEqual(await processDates(), ['PAUSED', processDay(-5), processDay(20), null]);
  await update({ status: 'DONE' });
  assert.deepEqual(await processDates(), ['DONE', processDay(-5), processDay(20), processDay(0)]);

  // 끝낸 뒤에 다른 것을 고쳐도 끝낸 날은 그대로다
  await prisma.study.update({ where: { id }, data: { doneOn: new Date(processDay(-1)) } });
  await update({ title: '이펙티브 타입스크립트 2판' });
  assert.equal((await getStudy(id)).doneOn, processDay(-1));
  await update({ status: 'ACTIVE' });
  assert.deepEqual(await processDates(), ['ACTIVE', processDay(-5), processDay(20), null]);
});

test('예정인 공부의 순서를 바꾸면 내 공부에만 저장되고, 상태가 바뀌어도 남는다', async () => {
  const mine = await processUser();
  const other = await processUser();
  const planned = { ...TEXTBOOK, status: 'PLANNED' };
  const [first, second, third] = [
    await mine.create('/studies', planned),
    await mine.create('/studies', planned),
    await mine.create('/studies', planned),
  ];
  const theirs = await other.create('/studies', planned);
  const processOrder = async ({ request }: typeof mine) =>
    ((await (await request('GET', '/studies')).json()) as { sortOrder: number | null }[]).map(({ sortOrder }) => sortOrder);

  assert.equal((await mine.request('PUT', '/studies/order', { ids: [second, theirs, first] })).status, 204);
  assert.deepEqual(await processOrder(mine), [2, 0, null]);
  assert.deepEqual(await processOrder(other), [null]);
  assert.equal((await mine.request('PATCH', `/studies/${second}`, { status: 'ACTIVE' })).status, 204);
  assert.deepEqual(await processOrder(mine), [2, 0, null]);

  for (const ids of [undefined, 'x', [third, 'x']]) {
    assert.equal((await mine.request('PUT', '/studies/order', { ids })).status, 400);
  }
});

test('올바르지 않은 값은 저장하지 않는다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, startOn: processDay(-3), noteUrl: 'http://example.com' });
  const saved = await getStudy(id);
  const wrongs = [
    { title: ' ' },
    { title: '가'.repeat(201) },
    { type: 'BOOK' },
    { status: 'READING' },
    { unit: '' },
    { unit: '가'.repeat(11) },
    { total: 0 },
    { total: 1.5 },
    { total: '8' },
    { startOn: processDay(1) },
    { startOn: '2026-02-30' },
    { dueOn: processDay(-4) },
    { materialUrl: 'javascript:alert(1)' },
    { noteUrl: 'github.com/example' },
    { noteUrl: 1 },
    { goalId: randomUUID() },
  ];
  for (const wrong of wrongs) {
    assert.equal((await request('POST', '/studies', { ...TEXTBOOK, startOn: processDay(-3), ...wrong })).status, 400, JSON.stringify(wrong));
    assert.equal((await request('PATCH', `/studies/${id}`, wrong)).status, 400, JSON.stringify(wrong));
  }
  assert.deepEqual(await getStudy(id), saved);
  assert.equal(((await (await request('GET', '/studies')).json()) as unknown[]).length, 1);
});

test('공부를 지우면 그 공부의 기록도 지워진다', async () => {
  const { userId, request, create } = await processUser();
  const id = await create('/studies', TEXTBOOK);
  await prisma.studyLog.create({ data: { userId, studyId: id, date: processToday(), startValue: 1, endValue: 1 } });
  assert.equal((await request('DELETE', `/studies/${id}`)).status, 204);
  assert.equal(await prisma.studyLog.count({ where: { userId } }), 0);
  assert.equal((await request('GET', `/studies/${id}`)).status, 404);
  assert.equal((await request('DELETE', `/studies/${id}`)).status, 404);
});

test('겹치는 구간은 한 번만 세고, 기록을 고치거나 지우면 진행률이 바뀐다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, startOn: processDay(-5) });
  const processProgress = async () => {
    const { doneCount, position, percent, dayCount, lastLogOn } = await getStudy(id);
    return [doneCount, position, percent, dayCount, lastLogOn];
  };
  await create(`/studies/${id}/logs`, { date: processDay(-3), startValue: 5, endValue: 5, memo: 'any 다루기' });
  const firstId = await create(`/studies/${id}/logs`, { date: processDay(-4), startValue: 1, endValue: 3 });
  assert.deepEqual(await processProgress(), [4, 5, 50, 2, processDay(-3)]);

  // 복습한 구간과 메모만 남긴 날은 진행률을 바꾸지 않는다
  await create(`/studies/${id}/logs`, { date: processDay(-3), startValue: 2, endValue: 3 });
  const memoId = await create(`/studies/${id}/logs`, { date: processDay(0), memo: ' 6장 절반까지 ' });
  assert.deepEqual(await processProgress(), [4, 5, 50, 3, processDay(0)]);
  const { logs } = await getStudy(id);
  assert.deepEqual(logs[0], {
    id: memoId,
    date: processDay(0),
    startValue: null,
    endValue: null,
    memo: '6장 절반까지',
    noteUrl: null,
  });
  const [listed] = (await (await request('GET', '/studies')).json()) as Record<string, unknown>[];
  assert.deepEqual([listed.percent, listed.logs], [50, undefined]);

  assert.equal((await request('PATCH', `/studies/${id}/logs/${firstId}`, { endValue: 4 })).status, 204);
  assert.deepEqual(await processProgress(), [5, 5, 63, 3, processDay(0)]);
  assert.equal((await request('DELETE', `/studies/${id}/logs/${firstId}`)).status, 204);
  assert.deepEqual(await processProgress(), [3, 5, 38, 2, processDay(0)]);
  assert.equal((await request('DELETE', `/studies/${id}/logs/${firstId}`)).status, 404);

  // 이미 한 진도보다 전체 분량을 작게 바꿀 수 없다
  assert.equal((await request('PATCH', `/studies/${id}`, { total: 4 })).status, 400);
  assert.equal((await request('PATCH', `/studies/${id}`, { total: 5 })).status, 204);
  assert.equal((await request('PATCH', `/studies/${id}`, { total: null })).status, 204);
  assert.equal((await getStudy(id)).percent, null);
});

test('첫 기록을 남기면 예정이던 공부가 시작되고, 앞선 기록은 시작일을 당긴다', async () => {
  const { request, create, getStudy } = await processUser();
  // 목표일이 이미 지났어도 시작할 수 있다
  const id = await create('/studies', { ...TEXTBOOK, status: 'PLANNED', dueOn: processDay(-3) });
  const logId = await create(`/studies/${id}/logs`, { date: processDay(-1), memo: '1장 시작' });
  const processState = async () => {
    const { status, startOn } = await getStudy(id);
    return [status, startOn];
  };
  assert.deepEqual(await processState(), ['ACTIVE', processDay(-1)]);
  assert.equal((await request('PATCH', `/studies/${id}`, { status: 'PAUSED' })).status, 204);
  await create(`/studies/${id}/logs`, { date: processDay(-2), startValue: 1, endValue: 1 });
  assert.deepEqual(await processState(), ['PAUSED', processDay(-2)]);
  assert.equal((await request('PATCH', `/studies/${id}/logs/${logId}`, { date: processDay(-4) })).status, 204);
  assert.deepEqual(await processState(), ['PAUSED', processDay(-4)]);
});

test('기록하면서 끝낼 수 있고, 되돌리면 전에 끝낸 날도 돌아온다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, startOn: processDay(-5) });
  const log = { date: processDay(-2), startValue: 1, endValue: 8 };
  assert.equal((await request('POST', `/studies/${id}/logs`, { ...log, status: 'PLANNED' })).status, 400);
  await create(`/studies/${id}/logs`, { ...log, status: 'DONE' });
  const { status, doneOn, percent } = await getStudy(id);
  assert.deepEqual([status, doneOn, percent], ['DONE', processDay(-2), 100]);

  assert.equal((await request('PATCH', `/studies/${id}`, { status: 'ACTIVE' })).status, 204);
  assert.equal((await request('PATCH', `/studies/${id}`, { status: 'DONE', doneOn: processDay(-2) })).status, 204);
  assert.equal((await getStudy(id)).doneOn, processDay(-2));
  for (const wrong of [processDay(1), processDay(-6)]) {
    assert.equal((await request('PATCH', `/studies/${id}`, { doneOn: wrong })).status, 400);
  }
});

test('올바르지 않은 기록은 저장하지 않는다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, startOn: processDay(-3) });
  const log = { date: processDay(0), startValue: 1, endValue: 2, memo: '메모' };
  const logId = await create(`/studies/${id}/logs`, log);
  const saved = await getStudy(id);
  for (const wrong of [
    { date: processDay(1) },
    { date: null },
    { startValue: 0 },
    { startValue: 1.5 },
    { endValue: 9 },
    { endValue: '2' },
    { startValue: 3 },
    { endValue: null },
    { memo: '가'.repeat(1001) },
    { noteUrl: 'javascript:alert(1)' },
    { startValue: null, endValue: null, memo: ' ' },
  ]) {
    assert.equal((await request('POST', `/studies/${id}/logs`, { ...log, ...wrong })).status, 400, JSON.stringify(wrong));
    assert.equal((await request('PATCH', `/studies/${id}/logs/${logId}`, wrong)).status, 400, JSON.stringify(wrong));
  }
  assert.deepEqual(await getStudy(id), saved);
});

test('같은 기록을 다시 보내도 한 번만 저장한다', async () => {
  const { request, create, getStudy } = await processUser();
  const id = await create('/studies', TEXTBOOK);
  const log = { id: randomUUID(), date: processDay(0), memo: '메모' };
  const responses = await Promise.all([1, 2].map(() => request('POST', `/studies/${id}/logs`, log)));
  assert.deepEqual(responses.map(({ status }) => status), [201, 201]);
  assert.equal(await create(`/studies/${id}/logs`, log), log.id);
  assert.equal((await getStudy(id)).logs.length, 1);
  // 다른 공부의 기록을 덮어쓰지 않는다
  const otherId = await create('/studies', TEXTBOOK);
  assert.equal((await request('POST', `/studies/${otherId}/logs`, log)).status, 409);
});

test('목표일까지 할 분량을 어제까지의 기록으로 계산하고, 프로젝트와 같은 기준으로 판단한다', () => {
  const today = new Date('2026-12-30');
  const processDate = (days: number) => new Date(today.getTime() + days * DAY);
  const processResult = (total: number | null, dueDays: number | null, logs: [days: number, start: number, end: number][], status = 'ACTIVE') =>
    processSchedule(
      {
        status: status as 'ACTIVE',
        total,
        startOn: processDate(-20),
        dueOn: dueDays === null ? null : processDate(dueDays),
        logs: logs.map(([days, startValue, endValue]) => ({ date: processDate(days), startValue, endValue }) as never),
      },
      today,
    );

  // 남은 300쪽을 오늘과 목표일까지 넣어 25일에 나눈다
  assert.deepEqual(processResult(400, 24, [[-1, 1, 100]]), { pace: 'LATE', quota: { amount: 12, days: 1 } });
  assert.deepEqual(processResult(8, 11, [[-1, 1, 4]]), { pace: 'LATE', quota: { amount: 1, days: 3 } });
  // 나누어떨어지지 않으면 목표일을 넘기지 않게 하루는 올리고 며칠은 내린다
  assert.deepEqual(processResult(30, 9, [[-1, 1, 15]]).quota, { amount: 2, days: 1 });
  assert.deepEqual(processResult(8, 21, [[-1, 1, 4]]).quota, { amount: 1, days: 5 });
  assert.deepEqual(processResult(8, 0, [[-1, 1, 7]]).quota, { amount: 1, days: 1 });
  // 오늘 기록해도 오늘 분량은 그대로다
  assert.deepEqual(processResult(400, 24, [[-1, 1, 100], [0, 101, 150]]).quota, { amount: 12, days: 1 });
  // 다 했으면 할 분량이 없다
  assert.deepEqual(processResult(8, 11, [[0, 1, 8]]), { pace: 'ON_TRACK', quota: null });
  assert.deepEqual(processResult(8, -1, [[-1, 1, 4]]), { pace: 'OVERDUE', quota: null });
  assert.deepEqual(processResult(null, -1, []), { pace: 'OVERDUE', quota: null });
  assert.deepEqual(processResult(8, 11, [[-14, 1, 4]]).pace, 'STOPPED');
  for (const [total, dueDays, status] of [[null, 11, 'ACTIVE'], [8, null, 'ACTIVE'], [8, 11, 'PAUSED'], [8, -1, 'DONE']] as const) {
    assert.deepEqual(processResult(total, dueDays, [[-1, 1, 4]], status), { pace: null, quota: null });
  }
});

test('공부 기록은 연결한 프로젝트의 활동으로 남고, 고치거나 지우면 함께 바뀐다', async () => {
  const { userId, request, create } = await processUser();
  const processGoal = (title: string) => create('/goals', { title, startOn: processDay(-40), dueOn: processDay(60) });
  const [goalId, otherId] = [await processGoal('학사'), await processGoal('이직')];
  const id = await create('/studies', { ...TEXTBOOK, goalId });
  const processEvents = async () =>
    (await prisma.activityEvent.findMany({ where: { userId } })).map((event) => [
      event.type,
      event.refId,
      event.date.toISOString().slice(0, 10),
      event.goalId,
    ]);
  const processPace = async () => (await (await request('GET', `/goals/${goalId}`)).json()).pace;
  assert.equal(await processPace(), 'STOPPED');

  const logId = await create(`/studies/${id}/logs`, { date: processDay(-1), memo: '1장' });
  assert.deepEqual(await processEvents(), [['STUDY', logId, processDay(-1), goalId]]);
  // 할 일로 재는 프로젝트는 진행률 없이 활동만 센다
  const goal = await (await request('GET', `/goals/${goalId}`)).json();
  assert.deepEqual([goal.pace, goal.percent, goal.studyCount], [null, null, 1]);

  assert.equal((await request('PATCH', `/studies/${id}/logs/${logId}`, { date: processDay(-2) })).status, 204);
  assert.equal((await request('PATCH', `/studies/${id}`, { goalId: otherId })).status, 204);
  assert.deepEqual(await processEvents(), [['STUDY', logId, processDay(-2), otherId]]);
  assert.equal((await request('DELETE', `/studies/${id}/logs/${logId}`)).status, 204);
  assert.deepEqual(await processEvents(), []);

  await create(`/studies/${id}/logs`, { date: processDay(0), memo: '2장' });
  assert.equal((await request('DELETE', `/studies/${id}`)).status, 204);
  assert.deepEqual(await processEvents(), []);
});

test('모든 공부의 기록을 최근 날짜부터 나눠서 준다', async () => {
  const { request, create } = await processUser();
  const other = await processUser();
  const book = await create('/studies', TEXTBOOK);
  const opic = await create('/studies', { title: 'OPIC', type: 'ETC', status: 'ACTIVE', unit: '회' });
  await create(`/studies/${book}/logs`, { date: processDay(-1), startValue: 1, endValue: 2, noteUrl: 'https://github.com/a' });
  await create(`/studies/${opic}/logs`, { date: processDay(0), memo: '자기소개' });
  await create(`/studies/${book}/logs`, { date: processDay(-3), memo: '머리말' });

  const processLogs = async (query = '') => (await request('GET', `/studies/logs${query}`)).json();
  const { count, logs } = await processLogs();
  assert.equal(count, 3);
  assert.deepEqual(
    logs.map((log: { date: string; study: { title: string } }) => [log.date, log.study.title]),
    [
      [processDay(0), 'OPIC'],
      [processDay(-1), TEXTBOOK.title],
      [processDay(-3), TEXTBOOK.title],
    ],
  );
  const { id: _id, ...second } = logs[1];
  assert.deepEqual(second, {
    date: processDay(-1),
    startValue: 1,
    endValue: 2,
    memo: null,
    noteUrl: 'https://github.com/a',
    study: { id: book, title: TEXTBOOK.title, unit: '챕터' },
  });
  const page = await processLogs('?limit=2');
  assert.deepEqual([page.count, page.logs.length], [3, 2]);
  assert.equal((await request('GET', '/studies/logs?limit=0')).status, 400);
  assert.deepEqual(await (await other.request('GET', '/studies/logs')).json(), { count: 0, logs: [] });
});

test('공부를 끝내면 활동으로 남고, 다시 공부하거나 지우면 사라진다', async () => {
  const { userId, request, create } = await processUser();
  const id = await create('/studies', { ...TEXTBOOK, startOn: processDay(-9) });
  const processDone = async () =>
    (await prisma.activityEvent.findMany({ where: { userId, type: 'STUDY_DONE' } })).map(({ refId, date }) => [
      refId,
      date.toISOString().slice(0, 10),
    ]);
  await create(`/studies/${id}/logs`, { date: processDay(-2), startValue: 1, endValue: 8, status: 'DONE' });
  assert.deepEqual(await processDone(), [[id, processDay(-2)]]);
  assert.equal((await request('PATCH', `/studies/${id}`, { doneOn: processDay(-1) })).status, 204);
  assert.deepEqual(await processDone(), [[id, processDay(-1)]]);
  assert.equal((await request('PATCH', `/studies/${id}`, { status: 'ACTIVE' })).status, 204);
  assert.deepEqual(await processDone(), []);
  assert.equal((await request('PATCH', `/studies/${id}`, { status: 'DONE' })).status, 204);
  assert.deepEqual(await processDone(), [[id, processDay(0)]]);
  assert.equal((await request('DELETE', `/studies/${id}`)).status, 204);
  assert.deepEqual(await processDone(), []);
});
