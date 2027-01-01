import 'reflect-metadata';
import './test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from './app.js';
import { processSetCookie } from './auth/signed-cookie.js';
import { PrismaService } from './prisma.service.js';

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

const processUpdate = (body: object, cookie = '') =>
  fetch(`${baseUrl}/api/me`, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

test('고른 색과 밝기, 주로 읽는 책 종류는 내 계정에만 저장된다', async () => {
  const mine = await processUser();
  const other = await processUser();

  assert.equal((await processUpdate({ themeColor: 'VIOLET', userId: other.id }, mine.cookie)).status, 200);
  assert.equal((await processUpdate({ themeMode: 'DARK' }, mine.cookie)).status, 200);
  assert.equal((await processUpdate({ defaultFormat: 'EBOOK' }, mine.cookie)).status, 200);

  const me = await fetch(`${baseUrl}/api/me`, { headers: { cookie: mine.cookie } });
  assert.deepEqual(await me.json(), {
    id: mine.id,
    nickname: '지은',
    role: 'MEMBER',
    themeColor: 'VIOLET',
    themeMode: 'DARK',
    defaultFormat: 'EBOOK',
    doneFeedbackCount: 0,
  });
  const untouched = await prisma.user.findUniqueOrThrow({ where: { id: other.id } });
  assert.deepEqual([untouched.themeColor, untouched.defaultFormat], ['GREEN', 'PAPER']);
});

test('닉네임은 앞뒤 공백을 지우고 내 것만 바뀐다', async () => {
  const mine = await processUser();
  const other = await processUser();

  const response = await processUpdate({ nickname: '  책 읽는 너구리 ', userId: other.id }, mine.cookie);
  assert.equal(response.status, 200);
  assert.equal(((await response.json()) as { nickname: string }).nickname, '책 읽는 너구리');
  assert.equal((await processUpdate({ nickname: '가'.repeat(20) }, mine.cookie)).status, 200);

  for (const nickname of ['', '   ', '가'.repeat(21), null, 1]) {
    assert.equal((await processUpdate({ nickname }, mine.cookie)).status, 400);
  }
  // 다른 설정만 바꿀 때는 닉네임이 그대로다
  assert.equal((await processUpdate({ themeMode: 'DARK' }, mine.cookie)).status, 200);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: mine.id } })).nickname, '가'.repeat(20));
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).nickname, '지은');
  assert.equal((await processUpdate({ nickname: '아무개' })).status, 401);
});

test('목록에 없는 값은 거절하고, 역할은 바꿀 수 없다', async () => {
  const { id, cookie } = await processUser();

  for (const body of [{ themeColor: 'RED' }, { themeColor: null }, { themeMode: 1 }, { defaultFormat: 'CD' }, { defaultFormat: null }]) {
    assert.equal((await processUpdate(body, cookie)).status, 400);
  }
  await processUpdate({ role: 'ADMIN' }, cookie);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).role, 'MEMBER');
});

test('로그인하지 않으면 바꿀 수 없다', async () => {
  assert.equal((await processUpdate({ themeColor: 'BLUE' })).status, 401);
});

test('계정을 삭제하면 내 기록만 모두 사라지고, 쓴 초대 코드로 다시 가입할 수 없다', async () => {
  const mine = await processUser();
  const other = await processUser();
  const day = new Date('2026-03-01');
  const invite = await prisma.inviteCode.create({
    data: {
      code: `T${randomUUID().slice(0, 7)}`,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: new Date(),
      usedByUserId: mine.id,
    },
  });
  for (const { id: userId } of [mine, other]) {
    const goal = await prisma.goal.create({ data: { userId, title: '정보처리기사', startOn: day, dueOn: day } });
    await prisma.task.create({
      data: { userId, title: '기출 풀기', goalId: goal.id, tags: { create: { userId, name: '공부' } } },
    });
    await prisma.habit.create({ data: { userId, title: '스트레칭', startOn: day, logs: { create: { date: day } } } });
    const book = await prisma.book.create({
      data: { userId, title: '아몬드', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
    });
    await prisma.note.create({ data: { userId, bookId: book.id, type: 'QUOTE', content: '문장', date: day } });
    await prisma.activityEvent.create({ data: { userId, type: 'READING', date: day, refId: randomUUID() } });
  }

  const response = await fetch(`${baseUrl}/api/me`, { method: 'DELETE', headers: { cookie: mine.cookie } });
  assert.equal(response.status, 204);
  assert.match(response.headers.get('set-cookie')!, /^session=;/);
  assert.equal((await fetch(`${baseUrl}/api/me`, { headers: { cookie: mine.cookie } })).status, 401);

  const processCounts = (userId: string) => {
    const where = { userId };
    return Promise.all([
      prisma.goal.count({ where }),
      prisma.task.count({ where }),
      prisma.tag.count({ where }),
      prisma.habit.count({ where }),
      prisma.book.count({ where }),
      prisma.note.count({ where }),
      prisma.activityEvent.count({ where }),
    ]);
  };
  assert.deepEqual(await processCounts(mine.id), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(await processCounts(other.id), [1, 1, 1, 1, 1, 1, 1]);

  const used = await prisma.inviteCode.delete({ where: { id: invite.id } });
  assert.ok(used.usedAt);
  assert.equal(used.usedByUserId, null);
});

test('시작하기 안내는 내 기록이 생길 때마다 체크되고, 그만 보면 계속 숨는다', async () => {
  const { id: userId, cookie } = await processUser();
  const other = await processUser();
  const processGuide = async () => (await fetch(`${baseUrl}/api/me/guide`, { headers: { cookie } })).json();
  const startOn = new Date('2026-03-01');
  await prisma.task.create({ data: { userId: other.id, title: '남의 할 일' } });
  // 가입할 때 저절로 생기는 독서 습관은 해 본 것으로 치지 않는다
  await prisma.habit.create({ data: { userId, title: '독서', isReading: true, startOn } });
  assert.deepEqual(await processGuide(), { isHidden: false, TASK: false, GOAL: false, BOOK: false, PUSH: false });

  await prisma.task.create({ data: { userId, title: '첫 할 일' } });
  await prisma.habit.create({ data: { userId, title: '스트레칭', startOn } });
  await prisma.book.create({ data: { userId, title: '책', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' } });
  await prisma.pushDevice.create({ data: { userId, endpoint: `https://push.test/${randomUUID()}`, p256dh: 'a', auth: 'b' } });
  assert.deepEqual(await processGuide(), { isHidden: false, TASK: true, GOAL: true, BOOK: true, PUSH: true });

  const processHide = (headers: HeadersInit) => fetch(`${baseUrl}/api/me/guide/hidden`, { method: 'PUT', headers });
  assert.equal((await processHide({})).status, 401);
  assert.equal((await processHide({ cookie })).status, 204);
  await prisma.task.deleteMany({ where: { userId } });
  assert.deepEqual(await processGuide(), { isHidden: true, TASK: false, GOAL: true, BOOK: true, PUSH: true });
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).isGuideHidden, false);
});
