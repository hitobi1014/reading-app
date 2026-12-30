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
  const request = (query: string) => fetch(`${baseUrl}/api/search?q=${encodeURIComponent(query)}`, { headers: { cookie } });
  return { id: user.id, request };
};

type Result = Record<'tasks' | 'goals' | 'habits' | 'studies' | 'books' | 'notes', { id: string; title?: string }[]>;

const processTitles = async (response: Response) => {
  const result = (await response.json()) as Result;
  return Object.fromEntries(Object.entries(result).map(([name, items]) => [name, items.map(({ title }) => title)]));
};

test('할 일, 목표, 습관, 공부, 책, 메모에서 띄어 쓴 말이 모두 든 것을 찾는다', async () => {
  const { id: userId, request } = await processUser();
  const other = await processUser();
  const day = new Date('2026-03-01');
  const tag = { create: { userId, name: '제주여행' } };
  await prisma.task.create({ data: { userId, title: '끝낸 여행 준비', doneAt: new Date() } });
  await prisma.task.create({ data: { userId, title: '숙소 예약', description: '여행 전날까지' } });
  await prisma.task.create({ data: { userId, title: '렌터카', tags: tag } });
  await prisma.task.create({ data: { userId: other.id, title: '남의 여행' } });
  await prisma.goal.create({ data: { userId, title: '봄', memo: '여행 가기', startOn: day, dueOn: day } });
  await prisma.habit.create({ data: { userId, title: '여행 영어', startOn: day } });
  const book = await prisma.book.create({
    data: { userId, title: '여행의 이유', author: '김영하', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
  });
  const study = { userId, type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터' } as const;
  await prisma.study.create({ data: { ...study, title: '여행 일본어', author: '김선생' } });
  await prisma.study.create({
    data: { ...study, title: 'OPIC', logs: { create: { userId, date: day, memo: '여행 롤플레이 표현' } } },
  });
  await prisma.note.create({ data: { userId, bookId: book.id, type: 'QUOTE', content: '여행은 돌아오는 것', date: day } });

  assert.deepEqual(await processTitles(await request('여행')), {
    tasks: ['렌터카', '숙소 예약', '끝낸 여행 준비'],
    goals: ['봄'],
    habits: ['여행 영어'],
    studies: ['OPIC', '여행 일본어'],
    books: ['여행의 이유'],
    notes: [undefined],
  });
  // 제목과 설명에 나뉘어 있어도 찾는다
  assert.deepEqual((await processTitles(await request(' 여행  숙소 '))).tasks, ['숙소 예약']);
  assert.deepEqual((await processTitles(await request('#제주'))).tasks, ['렌터카']);
  assert.deepEqual((await processTitles(await request('김영하 이유'))).books, ['여행의 이유']);
  assert.deepEqual((await processTitles(await request('김선생'))).studies, ['여행 일본어']);
  const found = (await (await request('opic 롤플레이')).json()) as { studies: { title: string; memo: string }[] };
  assert.deepEqual(
    found.studies.map(({ title, memo }) => [title, memo]),
    [['OPIC', '여행 롤플레이 표현']],
  );
  assert.deepEqual((await processTitles(await other.request('여행'))).studies, []);
  assert.deepEqual((await processTitles(await other.request('여행'))).tasks, ['남의 여행']);
});

test('기호도 쓴 그대로 찾고, 빈 말은 아무것도 찾지 않는다', async () => {
  const { id: userId, request } = await processUser();
  await prisma.task.createMany({
    data: ['할인 50% 확인', 'a_b 파일', String.raw`C:\\작업`, '그냥'].map((title) => ({ userId, title })),
  });
  assert.deepEqual((await processTitles(await request('%'))).tasks, ['할인 50% 확인']);
  assert.deepEqual((await processTitles(await request('_'))).tasks, ['a_b 파일']);
  assert.equal((await processTitles(await request('\\\\'))).tasks.length, 1);
  assert.deepEqual((await processTitles(await request('A_B'))).tasks, ['a_b 파일']);
  assert.deepEqual((await processTitles(await request('  '))).tasks, []);
  assert.equal((await request('가'.repeat(101))).status, 400);
});
