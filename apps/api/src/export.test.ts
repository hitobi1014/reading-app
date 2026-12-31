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

const processUser = async (title: string) => {
  const day = new Date('2026-03-01');
  const user = await prisma.user.create({
    data: {
      provider: 'GOOGLE',
      providerUserId: `test-${randomUUID()}`,
      nickname: title,
      goals: {
        create: {
          title,
          startOn: day,
          dueOn: day,
          milestones: { create: { title, dueOn: day } },
          logs: { create: { date: day, value: 1 } },
        },
      },
      habits: { create: { title, startOn: day, logs: { create: { date: day, note: title } } } },
      ddays: { create: { kind: 'UPCOMING', title, date: day } },
      plans: { create: { period: 'MONTH', startOn: day, resolution: title } },
      bodyLogs: { create: { date: day, weight: 60 } },
      books: { create: { title, format: 'PAPER', progressUnit: 'PAGE', status: 'READING' } },
      badges: { create: { key: 'FIRST_NOTE' } },
      feedbacks: { create: { type: 'IDEA', content: title } },
      pushDevices: { create: { endpoint: `https://push.example/${randomUUID()}`, p256dh: 'secret-key', auth: 'secret-auth' } },
    },
    include: { books: true },
  });
  createdUserIds.push(user.id);
  const owner = { userId: user.id, date: day };
  await prisma.collection.create({ data: { userId: user.id, name: title, books: { connect: { id: user.books[0].id } } } });
  await prisma.readingLog.create({ data: { ...owner, bookId: user.books[0].id, startValue: 0, endValue: 10 } });
  await prisma.note.create({ data: { ...owner, bookId: user.books[0].id, type: 'QUOTE', content: title } });
  await prisma.study.create({
    data: {
      userId: user.id,
      title,
      type: 'TEXTBOOK',
      status: 'ACTIVE',
      unit: '챕터',
      startOn: day,
      logs: { create: { ...owner, startValue: 1, endValue: 2, memo: title } },
    },
  });
  const career = await prisma.career.create({
    data: {
      userId: user.id, company: title, employment: 'FULL_TIME', role: title, startOn: day,
      logs: { create: { title, date: day } },
    },
  });
  const goal = await prisma.goal.findFirstOrThrow({ where: { userId: user.id } });
  await prisma.careerWork.create({ data: { careerId: career.id, goalId: goal.id, duties: title, skills: [title] } });
  await prisma.task.create({
    data: { ...owner, title, doneAt: new Date('2026-03-01T12:00:00Z'), tags: { create: { userId: user.id, name: title } } },
  });
  let cookie = '';
  const res = { cookie: (name: string, value: string) => (cookie = `${name}=${value}`) };
  processSetCookie(res as unknown as ExpressResponse, 'session', { userId: user.id });
  return { providerUserId: user.providerUserId, cookie };
};

test('내 기록을 모두 담고, 다른 사람의 기록과 로그인, 알림 정보는 담지 않는다', async () => {
  const mine = await processUser('지은의 기록');
  await processUser('민수의 기록');

  const response = await fetch(`${baseUrl}/api/export`, { headers: { cookie: mine.cookie } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type')!, /application\/json/);
  const text = await response.text();
  for (const hidden of ['민수', mine.providerUserId, 'secret-', 'push.example', 'userId'])
    assert.ok(!text.includes(hidden), hidden);

  const file = JSON.parse(text);
  for (const key of ['goals', 'tasks', 'tags', 'habits', 'ddays', 'plans', 'bodyLogs', 'books', 'collections', 'studies', 'careers', 'badges', 'feedbacks'])
    assert.equal(file[key].length, 1, key);
  assert.equal(file.goals[0].milestones[0].dueOn, '2026-03-01');
  assert.equal(file.goals[0].logs[0].value, 1);
  assert.equal(file.habits[0].logs[0].note, '지은의 기록');
  assert.equal(file.ddays[0].date, '2026-03-01');
  assert.equal(file.books[0].logs[0].endValue, 10);
  assert.equal(file.books[0].notes[0].content, '지은의 기록');
  assert.deepEqual(file.collections[0].books, [{ id: file.books[0].id, title: '지은의 기록' }]);
  assert.equal(file.studies[0].startOn, '2026-03-01');
  assert.equal(file.studies[0].logs[0].memo, '지은의 기록');
  assert.equal(file.careers[0].startOn, '2026-03-01');
  assert.deepEqual(file.careers[0].works[0].skills, ['지은의 기록']);
  assert.equal(file.careers[0].logs[0].title, '지은의 기록');
  assert.deepEqual(file.tasks[0].tags, [{ name: '지은의 기록' }]);
  assert.equal(file.tasks[0].date, '2026-03-01');
  assert.equal(file.tasks[0].doneAt, '2026-03-01T12:00:00.000Z');
});

test('로그인하지 않으면 내려받을 수 없다', async () => {
  assert.equal((await fetch(`${baseUrl}/api/export`)).status, 401);
});
