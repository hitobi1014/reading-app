import 'reflect-metadata';
import './test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Express, Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from './app.js';
import { processSetCookie } from './auth/signed-cookie.js';
import { PrismaService } from './prisma.service.js';

// 로그인하기 전에 쓰거나, 다른 비밀값으로 확인하는 주소
const PUBLIC_ROUTES = [
  'GET /api/health',
  'GET /api/auth/google',
  'GET /api/auth/google/callback',
  'POST /api/auth/logout',
  'POST /api/invites/verify',
  'POST /api/push/send',
];
const MARK = '지은만 보는 기록';
const DAY = '2026-03-02';

const createdUserIds: string[] = [];
let app: NestExpressApplication;
let prisma: PrismaService;
let baseUrl: string;
let routes: { method: string; path: string }[];

before(async () => {
  app = await createApp();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
  routes = (app.getHttpAdapter().getInstance() as Express).router.stack.flatMap(({ route }) =>
    route ? [{ method: route.stack[0].method.toUpperCase(), path: route.path }] : [],
  );
});

after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await app.close();
});

const processUser = async (nickname: string) => {
  const user = await prisma.user.create({ data: { provider: 'GOOGLE', providerUserId: `test-${randomUUID()}`, nickname } });
  createdUserIds.push(user.id);
  let cookie = '';
  const res = { cookie: (name: string, value: string) => (cookie = `${name}=${value}`) };
  processSetCookie(res as unknown as ExpressResponse, 'session', { userId: user.id });
  return (method: string, path: string, body?: object) =>
    fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
};

test('로그인하지 않으면 공개한 주소 말고는 아무것도 쓸 수 없다', async () => {
  assert.ok(routes.length > 60);
  for (const { method, path } of routes) {
    if (PUBLIC_ROUTES.includes(`${method} ${path}`)) continue;
    const response = await fetch(`${baseUrl}${path.replace(/:\w+/g, randomUUID())}`, { method });
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

test('다른 사람의 번호를 알아도 그 사람의 기록을 보거나 바꿀 수 없다', async () => {
  const mine = await processUser('지은');
  const other = await processUser('민수');

  const goal = { title: MARK, startOn: DAY, dueOn: '2026-12-31', measure: 'NUMBER', unit: '점', startValue: 0, targetValue: 10 };
  const habit = { title: MARK, startOn: DAY, frequency: 'WEEKLY', weeklyCount: 3 };
  const dday = { kind: 'QUIT', title: MARK, date: DAY, ending: 'QUIT' };
  const book = { title: MARK, format: 'PAPER', progressUnit: 'PAGE', total: 300, status: 'READING' };
  const study = { title: MARK, type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터', total: 8, startOn: DAY };
  const career = { company: MARK, employment: 'FULL_TIME', role: MARK, startOn: DAY };
  const work = { title: MARK, startOn: DAY, endOn: '2026-05-01', skills: [MARK] };
  const milestone = { title: MARK, dueOn: '2026-06-30' };
  const note = { type: 'QUOTE', content: MARK };
  const create = async (path: string, body: object) => {
    const response = await mine('POST', path, body);
    const text = await response.text();
    assert.equal(response.status, 201, `${path} ${text}`);
    return JSON.parse(text);
  };

  const goalId = (await create('/goals', goal)).id;
  await create(`/goals/${goalId}/milestones`, milestone);
  const milestoneId = (await prisma.milestone.findFirstOrThrow({ where: { goalId } })).id;
  const taskId = (await create('/tasks', { title: MARK, date: DAY, tags: [MARK.replaceAll(' ', '')], goalId, milestoneId })).id;
  const habitId = (await create('/habits', { ...habit, goalId })).id;
  const ddayId = (await create('/ddays', dday)).id;
  const bookId = (await create('/books', { ...book, goalId })).id;
  await create(`/books/${bookId}/logs`, { date: DAY, startValue: 0, endValue: 10 });
  const logId = (await prisma.readingLog.findFirstOrThrow({ where: { bookId } })).id;
  await create(`/books/${bookId}/notes`, note);
  await create('/feedback', { type: 'IDEA', content: MARK });
  const noteId = (await prisma.note.findFirstOrThrow({ where: { bookId } })).id;
  const studyId = (await create('/studies', { ...study, goalId })).id;
  const studyLogId = (await create(`/studies/${studyId}/logs`, { date: DAY, memo: MARK })).id;
  const collectionId = (await create('/collections', { name: MARK })).id;
  const careerId = (await create('/careers', career)).id;
  const workId = (await create(`/careers/${careerId}/works`, work)).id;
  const careerLog = { careerId, workId, title: MARK, date: DAY };
  const careerLogId = (await create('/careers/logs', careerLog)).id;
  const doneId = (await create('/books', { ...book, status: 'FINISHED', startedOn: DAY, finishedOn: DAY })).id;
  for (const [path, body] of [
    [`/goals/${goalId}/logs/${DAY}`, { value: 1 }],
    [`/habits/${habitId}/logs/${DAY}`, { note: MARK }],
    [`/body/${DAY}`, { weight: 60 }],
    [`/collections/${collectionId}/books`, { ids: [bookId] }],
    ['/plans/month/2026-03-01', { focusIds: [goalId], resolution: MARK }],
  ] as const) {
    const response = await mine('PUT', path, body);
    assert.ok(response.ok, `${path} ${await response.text()}`);
  }

  const processSnapshot = async () => {
    const { exportedAt: _exportedAt, ...records } = await (await mine('GET', '/export')).json();
    return records;
  };
  const before = await processSnapshot();

  // 지은이 보내면 모두 성공하는 요청이다. 그래야 민수의 요청이 잘못된 값 때문에 거절된 것이 아님을 알 수 있다
  const requests: [method: string, path: string, body?: object][] = [
    ['GET', `/goals/${goalId}`],
    ['PATCH', `/goals/${goalId}`, { title: '바꿈' }],
    ['POST', '/goals', { ...goal, title: '새 프로젝트', parentId: goalId }],
    ['POST', `/goals/${goalId}/milestones`, milestone],
    ['PATCH', `/goals/${goalId}/milestones/${milestoneId}`, milestone],
    ['PUT', `/goals/${goalId}/logs/${DAY}`, { value: 2 }],
    ['DELETE', `/goals/${goalId}/logs/${DAY}`],
    ['POST', '/tasks', { title: '새 할 일', goalId }],
    ['PATCH', `/tasks/${taskId}`, { title: '바꿈' }],
    ['PUT', `/tasks/${taskId}/done`],
    ['DELETE', `/tasks/${taskId}/done`],
    ['GET', `/habits/${habitId}`],
    ['POST', '/habits', { ...habit, goalId }],
    ['PUT', `/habits/${habitId}`, habit],
    ['PUT', `/habits/${habitId}/paused`, { isPaused: true }],
    ['PUT', `/habits/${habitId}/logs/${DAY}`, { note: '바꿈' }],
    ['DELETE', `/habits/${habitId}/logs/${DAY}`],
    ['PUT', `/ddays/${ddayId}`, dday],
    ['PUT', `/ddays/${ddayId}/pinned`, { isPinned: true }],
    ['PUT', `/ddays/${ddayId}/restart`, { date: '2026-03-03' }],
    ['DELETE', `/ddays/${ddayId}`],
    ['PUT', '/plans/month/2026-04-01', { focusIds: [goalId], resolution: null }],
    ['GET', `/books/${bookId}`],
    ['POST', '/books', { ...book, goalId }],
    ['PATCH', `/books/${bookId}`, { title: '바꿈' }],
    ['POST', `/books/${bookId}/logs`, { date: DAY, startValue: 10, endValue: 20 }],
    ['PATCH', `/books/${bookId}/logs/${logId}`, { date: DAY, startValue: 0, endValue: 5 }],
    ['DELETE', `/books/${bookId}/logs/${logId}`],
    ['POST', `/books/${bookId}/notes`, note],
    ['PATCH', `/books/${bookId}/notes/${noteId}`, note],
    ['DELETE', `/books/${bookId}/notes/${noteId}`],
    ['PUT', '/books/best/2026', { id: doneId }],
    ['POST', `/books/${doneId}/reread`, { startedOn: DAY }],
    ['PUT', `/collections/${collectionId}`, { name: '바꿈' }],
    ['PUT', `/collections/${collectionId}/books`, { ids: [doneId] }],
    ['PUT', `/books/${bookId}/collections`, { ids: [collectionId] }],
    ['DELETE', `/collections/${collectionId}`],
    ['GET', `/studies/${studyId}`],
    ['POST', '/studies', { ...study, goalId }],
    ['PATCH', `/studies/${studyId}`, { title: '바꿈' }],
    ['POST', `/studies/${studyId}/logs`, { date: DAY, startValue: 1, endValue: 2 }],
    ['PATCH', `/studies/${studyId}/logs/${studyLogId}`, { memo: '바꿈' }],
    ['DELETE', `/studies/${studyId}/logs/${studyLogId}`],
    ['DELETE', `/studies/${studyId}`],
    ['PUT', `/careers/${careerId}`, career],
    ['POST', `/careers/${careerId}/works`, work],
    ['PUT', `/careers/${careerId}/works/${workId}`, work],
    ['POST', '/careers/logs', careerLog],
    ['PUT', `/careers/logs/${careerLogId}`, careerLog],
    ['DELETE', `/careers/logs/${careerLogId}`],
    ['DELETE', `/careers/${careerId}/works/${workId}`],
    ['DELETE', `/careers/${careerId}`],
    ['DELETE', `/goals/${goalId}/milestones/${milestoneId}`],
    ['DELETE', `/goals/${goalId}`],
    ['DELETE', `/tasks/${taskId}`],
    ['DELETE', `/habits/${habitId}`],
    ['POST', `/books/${bookId}/genre`],
    ['DELETE', `/books/${bookId}`],
  ];
  const processIsRoute = (pattern: string, path: string) => new RegExp(`^${pattern.replace(/:\w+/g, '[^/]+')}$`).test(path);
  for (const { method, path } of routes.filter(({ path }) => /:\w*id/i.test(path) && !path.includes('/admin/'))) {
    assert.ok(
      requests.some(([sent, url]) => sent === method && processIsRoute(path, `/api${url}`)),
      `${method} ${path}도 확인해야 한다`,
    );
  }

  for (const [method, path, body] of requests) {
    const response = await other(method, path, body);
    assert.ok([400, 404].includes(response.status), `${method} ${path} ${response.status}`);
    assert.ok(!(await response.text()).includes(MARK), `${method} ${path}`);
  }
  // 목록으로 보내는 순서는 내 것이 아닌 번호를 건너뛴다
  await other('PUT', '/tasks/order', { ids: [taskId] });
  await other('PUT', '/books/order', { ids: [bookId] });
  // 기기에서 만든 번호가 다른 사람의 것과 같아도 덮어쓰지 않는다
  await other('POST', '/tasks', { id: taskId, title: '덮어쓰기' });
  await other('POST', `/books/${bookId}/logs`, { id: logId, date: DAY, startValue: 0, endValue: 1 });
  assert.equal((await other('DELETE', `/body/${DAY}`)).status < 500, true);
  assert.deepEqual(await processSnapshot(), before);

  for (const { method, path } of routes) {
    // 도서 검색은 내 기록이 아니라 YES24에 묻는다
    if (method !== 'GET' || /:\w*id|\/auth\/|\/search$/i.test(path)) continue;
    const url = path.replace(':startOn', path.includes('week') ? DAY : path.includes('year') ? '2026-01-01' : '2026-03-01');
    const text = await (await other('GET', url.replace('/api', ''))).text();
    for (const secret of [MARK, goalId, taskId, habitId, ddayId, bookId, collectionId, studyId, careerId, workId]) assert.ok(!text.includes(secret), `${path} ${text}`);
  }

  for (const [method, path, body] of requests) {
    const response = await mine(method, path, body);
    assert.ok(response.ok, `${method} ${path} ${response.status} ${await response.text()}`);
  }
});

test('초대 코드와 받은 의견은 관리자만 다룬다', async () => {
  const other = await processUser('민수');
  for (const [method, path] of [
    ['GET', '/admin/invites'],
    ['POST', '/admin/invites'],
    ['DELETE', `/admin/invites/${randomUUID()}`],
    ['GET', '/admin/feedback'],
    ['PUT', `/admin/feedback/${randomUUID()}`],
  ]) {
    assert.equal((await other(method, path)).status, 403, `${method} ${path}`);
  }
});
