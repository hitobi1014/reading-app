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
  const request = (method: string, path: string, body?: object) =>
    fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  const create = async (path: string, body: object) => {
    const response = await request('POST', path, body);
    assert.equal(response.status, 201);
    return ((await response.json()) as { id: string }).id;
  };
  return {
    request,
    create,
    createBook: (status = 'PLANNED') =>
      create('/books', { title: '책', format: 'PAPER', progressUnit: 'PAGE', status }),
    /** 컬렉션 이름과 들어 있는 책 */
    getCollections: async () =>
      ((await (await request('GET', '/collections')).json()) as { name: string; bookIds: string[] }[]).map(
        ({ name, bookIds }) => [name, bookIds.toSorted()],
      ),
  };
};

test('한 권을 여러 컬렉션에 넣고, 컬렉션을 지워도 책은 남는다', async () => {
  const { request, create, createBook, getCollections } = await processUser();
  const [plannedId, finishedId] = [await createBook(), await createBook('FINISHED')];
  const lifeId = await create('/collections', { name: ' 인생책 ' });
  const workId = await create('/collections', { name: '직무' });

  // 컬렉션에서 책을 고르고, 책에서 컬렉션을 고른다
  assert.equal((await request('PUT', `/collections/${lifeId}/books`, { ids: [plannedId, finishedId] })).status, 204);
  assert.equal((await request('PUT', `/books/${finishedId}/collections`, { ids: [lifeId, workId] })).status, 204);
  assert.deepEqual(await getCollections(), [
    ['인생책', [plannedId, finishedId].sort()],
    ['직무', [finishedId]],
  ]);
  assert.equal((await request('PUT', `/books/${finishedId}/collections`, { ids: [workId] })).status, 204);
  assert.equal((await request('PUT', `/collections/${lifeId}`, { name: '다시 읽고 싶은 책' })).status, 204);
  assert.deepEqual(await getCollections(), [
    ['다시 읽고 싶은 책', [plannedId]],
    ['직무', [finishedId]],
  ]);

  // 책을 지우면 컬렉션에서도 빠진다
  assert.equal((await request('DELETE', `/books/${plannedId}`)).status, 204);
  assert.equal((await request('DELETE', `/collections/${workId}`)).status, 204);
  assert.deepEqual(await getCollections(), [['다시 읽고 싶은 책', []]]);
  assert.equal((await request('GET', `/books/${finishedId}`)).status, 200);
  assert.equal((await request('DELETE', `/collections/${workId}`)).status, 404);
});

test('이름이 비었거나 길거나 겹치면 저장하지 않는다', async () => {
  const mine = await processUser();
  const other = await processUser();
  await mine.create('/collections', { name: '인생책' });
  const id = await mine.create('/collections', { name: '직무' });
  for (const name of ['', '  ', 'ㄱ'.repeat(41), 1, null]) {
    assert.equal((await mine.request('POST', '/collections', { name })).status, 400, `${name}`);
  }
  assert.equal((await mine.request('POST', '/collections', { name: '인생책 ' })).status, 409);
  assert.equal((await mine.request('PUT', `/collections/${id}`, { name: '인생책' })).status, 409);
  assert.equal((await mine.request('PUT', `/collections/${id}/books`, { ids: ['책'] })).status, 400);
  // 다른 사람과는 이름이 같아도 된다
  await other.create('/collections', { name: '인생책' });
});

test('다른 사람의 책이나 컬렉션은 서로 넣을 수 없다', async () => {
  const mine = await processUser();
  const other = await processUser();
  const bookId = await mine.createBook();
  const collectionId = await mine.create('/collections', { name: '인생책' });
  const otherBookId = await other.createBook();
  const otherCollectionId = await other.create('/collections', { name: '직무' });

  await other.request('PUT', `/collections/${otherCollectionId}/books`, { ids: [bookId, otherBookId] });
  await other.request('PUT', `/books/${otherBookId}/collections`, { ids: [collectionId, otherCollectionId] });
  assert.deepEqual(await other.getCollections(), [['직무', [otherBookId]]]);
  assert.deepEqual(await mine.getCollections(), [['인생책', []]]);
  assert.equal((await other.request('PUT', `/collections/${collectionId}/books`, { ids: [] })).status, 404);
  assert.equal((await other.request('PUT', `/books/${bookId}/collections`, { ids: [] })).status, 404);
});
