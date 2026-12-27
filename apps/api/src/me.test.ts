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

test('고른 색과 밝기는 내 계정에만 저장된다', async () => {
  const mine = await processUser();
  const other = await processUser();

  assert.equal((await processUpdate({ themeColor: 'VIOLET', userId: other.id }, mine.cookie)).status, 200);
  assert.equal((await processUpdate({ themeMode: 'DARK' }, mine.cookie)).status, 200);

  const me = await fetch(`${baseUrl}/api/me`, { headers: { cookie: mine.cookie } });
  assert.deepEqual(await me.json(), { id: mine.id, nickname: '지은', role: 'MEMBER', themeColor: 'VIOLET', themeMode: 'DARK' });
  const untouched = await prisma.user.findUniqueOrThrow({ where: { id: other.id } });
  assert.equal(untouched.themeColor, 'GREEN');
});

test('목록에 없는 값은 거절하고, 역할은 바꿀 수 없다', async () => {
  const { id, cookie } = await processUser();

  for (const body of [{ themeColor: 'RED' }, { themeColor: null }, { themeMode: 1 }]) {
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
