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
import { DAY } from '../tasks/task-date.js';

type Feedback = { id: string; type: string; content: string; status: string; updateId: string | null; device?: string; page?: string | null; appVersion?: string | null; user?: { nickname: string } };

const GALAXY =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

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

const processUser = async (nickname: string, role: 'ADMIN' | 'MEMBER' = 'MEMBER') => {
  const user = await prisma.user.create({
    data: { provider: 'GOOGLE', providerUserId: `test-${randomUUID()}`, nickname, role },
  });
  createdUserIds.push(user.id);
  let cookie = '';
  const res = { cookie: (name: string, value: string) => (cookie = `${name}=${value}`) };
  processSetCookie(res as unknown as ExpressResponse, 'session', { userId: user.id });
  const request = (method: string, path: string, body?: object, userAgent = GALAXY) =>
    fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json', 'user-agent': userAgent },
      body: body && JSON.stringify(body),
    });
  return { id: user.id, request };
};

test('보낸 의견은 관리자에게 보이고, 관리자가 바꾼 상태는 보낸 사람에게 보인다', async () => {
  const member = await processUser('민수');
  const admin = await processUser('지은', 'ADMIN');
  assert.equal((await member.request('POST', '/feedback', { type: 'BUG', content: '  흰 화면이 나와요  ', page: '책 상세', appVersion: '2026.12.31.2' })).status, 201);
  assert.equal((await member.request('POST', '/feedback', { type: 'IDEA', content: '요일별 습관' }, IPHONE)).status, 201);

  const received = (await (await admin.request('GET', '/admin/feedback')).json()) as Feedback[];
  const [idea, bug] = received.filter(({ user }) => user?.nickname === '민수');
  assert.deepEqual([bug.type, bug.content, bug.device, bug.status], ['BUG', '흰 화면이 나와요', 'Android, 삼성 인터넷', 'NEW']);
  assert.deepEqual([bug.page, bug.appVersion], ['책 상세', '2026.12.31.2']);
  // 화면과 버전을 보내지 않는 이전 화면에서도 보낼 수 있다
  assert.deepEqual([idea.device, idea.page, idea.appVersion], ['iPhone, Safari', null, null]);

  assert.equal((await admin.request('PUT', `/admin/feedback/${bug.id}`, { status: 'DONE' })).status, 204);
  const mine = (await (await member.request('GET', '/feedback')).json()) as Feedback[];
  assert.deepEqual(
    mine.map(({ content, status }) => [content, status]),
    [
      ['요일별 습관', 'NEW'],
      ['흰 화면이 나와요', 'DONE'],
    ],
  );
});

test('반영한 의견은 소식과 함께, 보낸 사람이 확인할 때까지 알려 준다', async () => {
  const member = await processUser('민수');
  const other = await processUser('서연');
  const admin = await processUser('지은', 'ADMIN');
  await member.request('POST', '/feedback', { type: 'IDEA', content: '사진으로 입력' });
  const processMine = async () => ((await (await member.request('GET', '/feedback')).json()) as Feedback[])[0];
  const processCount = async () =>
    ((await (await member.request('GET', '/me')).json()) as { doneFeedbackCount: number }).doneFeedbackCount;
  const { id } = await processMine();
  const processMove = async (body: object) => (await admin.request('PUT', `/admin/feedback/${id}`, body)).status;

  assert.equal(await processMove({ status: 'DONE', updateId: '../admin' }), 400);
  assert.equal(await processMove({ status: 'CHECKED', updateId: 'inbody-image' }), 204);
  assert.deepEqual([(await processMine()).updateId, await processCount()], [null, 0]);
  assert.equal(await processMove({ status: 'DONE', updateId: 'inbody-image' }), 204);
  assert.deepEqual([(await processMine()).updateId, await processCount()], ['inbody-image', 1]);

  // 다른 사람이 확인해도 그대로 남고, 확인한 뒤에는 같은 상태로 다시 바꿔도 알리지 않는다
  assert.equal((await other.request('PUT', '/feedback/seen')).status, 204);
  assert.equal(await processCount(), 1);
  assert.equal((await member.request('PUT', '/feedback/seen')).status, 204);
  assert.equal(await processMove({ status: 'DONE', updateId: 'inbody-image' }), 204);
  assert.equal(await processCount(), 0);

  // 되돌리면 소식도 함께 뗀다. 소식을 모르는 이전 화면에서도 반영할 수 있다
  assert.equal(await processMove({ status: 'NEW' }), 204);
  assert.equal((await processMine()).updateId, null);
  assert.equal(await processMove({ status: 'DONE' }), 204);
  assert.deepEqual([(await processMine()).updateId, await processCount()], [null, 1]);
});

test('새 의견의 수는 관리자에게만 알려 준다', async () => {
  const member = await processUser('민수');
  const admin = await processUser('지은', 'ADMIN');
  await member.request('POST', '/feedback', { type: 'IDEA', content: '아이디어' });
  const { newFeedbackCount } = (await (await admin.request('GET', '/me')).json()) as { newFeedbackCount: number };
  assert.ok(newFeedbackCount >= 1);
  assert.ok(!('newFeedbackCount' in ((await (await member.request('GET', '/me')).json()) as object)));
});

test('다른 사람이 보낸 의견은 내 목록에 없다', async () => {
  const [first, second] = [await processUser('민수'), await processUser('서연')];
  await first.request('POST', '/feedback', { type: 'IDEA', content: '아이디어' });
  assert.deepEqual(await (await second.request('GET', '/feedback')).json(), []);
});

test('올바르지 않은 의견과 상태는 받지 않는다', async () => {
  const { request } = await processUser('지은', 'ADMIN');
  for (const body of [
    { type: 'BUG', content: '  ' },
    { type: 'BUG', content: '가'.repeat(1001) },
    { type: 'BUG', content: 1 },
    { type: 'OTHER', content: '내용' },
    { content: '내용' },
    { type: 'BUG', content: '내용', page: '' },
    { type: 'BUG', content: '내용', page: '가'.repeat(41) },
    { type: 'BUG', content: '내용', appVersion: '최신' },
  ]) {
    assert.equal((await request('POST', '/feedback', body)).status, 400, JSON.stringify(body).slice(0, 50));
  }
  assert.equal((await request('PUT', `/admin/feedback/${randomUUID()}`, { status: 'READ' })).status, 400);
  assert.equal((await request('PUT', `/admin/feedback/${randomUUID()}`, { status: 'DONE' })).status, 404);
});

test('한 사람이 24시간 동안 20개까지만 보낼 수 있다', async () => {
  const { id, request } = await processUser('민수');
  const processCreate = (count: number, createdAt: Date) =>
    prisma.feedback.createMany({
      data: Array.from({ length: count }, () => ({ userId: id, type: 'BUG', content: '버그', createdAt })),
    });
  await processCreate(5, new Date(Date.now() - DAY - 1000));
  await processCreate(19, new Date());
  assert.equal((await request('POST', '/feedback', { type: 'BUG', content: '스무 번째' })).status, 201);
  assert.equal((await request('POST', '/feedback', { type: 'BUG', content: '스물한 번째' })).status, 429);
});
