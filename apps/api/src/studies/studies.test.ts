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
    goal: { id: goalId, title: '이직' },
  });

  const opicId = await create('/studies', { title: 'OPIC 말하기', type: 'ETC', status: 'ACTIVE', unit: '회' });
  const opic = await getStudy(opicId);
  assert.deepEqual([opic.total, opic.startOn, opic.dueOn, opic.goal], [null, processDay(0), null, null]);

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
