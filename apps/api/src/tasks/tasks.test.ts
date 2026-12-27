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
import { processNextDate, processToday } from './task-date.js';

type Task = {
  id: string;
  title: string;
  description: string | null;
  checklist: { title: string; isDone: boolean }[];
  priority: number | null;
  tags: string[];
  date: string | null;
  time: string | null;
  postponeCount: number;
  repeatRule: string | null;
  doneAt: string | null;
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

const processRequest = (cookie: string, method: string, path = '', body?: object) =>
  fetch(`${baseUrl}/api/tasks${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processCreate = async (cookie: string, body: object) => {
  const response = await processRequest(cookie, 'POST', '', body);
  assert.equal(response.status, 201);
  return (await response.json()) as Task;
};

const processList = async (cookie: string) => (await (await processRequest(cookie, 'GET')).json()) as Task[];

const processTags = async (cookie: string) =>
  (await (await fetch(`${baseUrl}/api/tags`, { headers: { cookie } })).json()) as string[];

const processText = (date: Date) => date.toISOString().slice(0, 10);

const processDays = (days: number) => processText(new Date(processToday().getTime() + days * 24 * 60 * 60 * 1000));

test('제목만으로 저장되고, 끝내면 활동 기록이 생기며, 취소하면 지워진다', async () => {
  const { id: userId, cookie } = await processUser();
  const task = await processCreate(cookie, { title: ' 세탁소 들르기 ' });
  assert.equal(task.title, '세탁소 들르기');
  assert.equal(task.date, null);

  // 빠르게 두 번 눌러도 한 번만 기록된다
  const responses = await Promise.all([1, 2].map(() => processRequest(cookie, 'PUT', `/${task.id}/done`)));
  assert.deepEqual(
    responses.map(({ status }) => status),
    [204, 204],
  );
  const events = await prisma.activityEvent.findMany({ where: { userId } });
  assert.deepEqual(
    events.map(({ refId, date }) => [refId, processText(date)]),
    [[task.id, processDays(0)]],
  );
  assert.ok((await processList(cookie))[0].doneAt);

  assert.equal((await processRequest(cookie, 'DELETE', `/${task.id}/done`)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 0);
  assert.equal((await processList(cookie))[0].doneAt, null);
});

test('어제 끝낸 할 일은 목록에 없고, 끝내지 않은 지난 할 일은 날짜 그대로 남는다', async () => {
  const { cookie } = await processUser();
  const done = await processCreate(cookie, { title: '어제 끝낸 일', date: processDays(-1) });
  const late = await processCreate(cookie, { title: '밀린 일', date: processDays(-1) });
  await prisma.task.update({
    where: { id: done.id },
    data: { doneAt: new Date(new Date(`${processDays(0)}T00:00:00+09:00`).getTime() - 1) },
  });
  assert.deepEqual(await processList(cookie), [late]);
});

test('끝낸 할 일은 최근에 끝낸 것부터 정한 수만큼 나오고, 끝낸 때를 지정해 되돌릴 수 있다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const processDone = async (request = cookie, query = '') =>
    (await (await processRequest(request, 'GET', `/done${query}`)).json()) as { count: number; tasks: Task[] };
  await processCreate(cookie, { title: '아직 안 한 일' });
  const ids: string[] = [];
  for (const days of [-40, -8, -1]) {
    const { id } = await processCreate(cookie, { title: `${days}일` });
    ids.push(id);
    await processRequest(cookie, 'PUT', `/${id}/done`, { doneAt: `${processDays(days)}T12:00:00Z` });
  }
  const { count, tasks } = await processDone(cookie, '?limit=2');
  assert.equal(count, 3);
  assert.deepEqual(
    tasks.map(({ title }) => title),
    ['-1일', '-8일'],
  );
  assert.deepEqual(await processDone(other.cookie), { count: 0, tasks: [] });

  await processRequest(cookie, 'DELETE', `/${ids[0]}/done`);
  assert.equal((await processDone()).count, 2);
  await processRequest(cookie, 'PUT', `/${ids[0]}/done`, { doneAt: `${processDays(-40)}T12:00:00Z` });
  assert.equal((await processDone()).tasks.at(-1)!.title, '-40일');

  for (const limit of ['0', '-1', 'x', '1.5']) {
    assert.equal((await processRequest(cookie, 'GET', `/done?limit=${limit}`)).status, 400, limit);
  }
});

test('반복 할 일을 끝내면 다음 할 일이 하나 생기고, 취소하면 손대지 않은 것만 지운다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, { title: '화분 물 주기', date: processDays(0), repeatRule: 'DAILY' });
  const processNext = async () => (await processList(cookie)).filter(({ id }) => id !== task.id);

  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const [next] = await processNext();
  assert.deepEqual([next.date, next.repeatRule], [processDays(1), 'DAILY']);
  await processRequest(cookie, 'DELETE', `/${task.id}/done`);
  assert.deepEqual(await processNext(), []);

  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const [edited] = await processNext();
  await processRequest(cookie, 'PATCH', `/${edited.id}`, { date: processDays(3) });
  await processRequest(cookie, 'DELETE', `/${task.id}/done`);
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  assert.deepEqual(
    (await processNext()).map(({ id, date }) => [id, date]),
    [[edited.id, processDays(3)]],
  );
});

test('밀린 반복 할 일을 끝내면 다음 할 일은 오늘 뒤로 생긴다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, { title: '환기', date: processDays(-5), repeatRule: 'DAILY' });
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  assert.equal((await processList(cookie)).find(({ id }) => id !== task.id)?.date, processDays(1));
});

test('반복 날짜를 계산한다', () => {
  const cases = [
    ['DAILY', '2026-12-31', '2027-01-01'],
    // 2026년 12월 25일은 금요일
    ['WEEKLY:1,5', '2026-12-25', '2026-12-28'],
    ['WEEKLY:5', '2026-12-25', '2027-01-01'],
    ['WEEKLY:7', '2026-12-25', '2026-12-27'],
    ['MONTHLY:31', '2027-01-31', '2027-02-28'],
    ['MONTHLY:31', '2027-02-28', '2027-03-31'],
    ['MONTHLY:31', '2028-01-31', '2028-02-29'],
    ['MONTHLY:25', '2026-12-25', '2027-01-25'],
    ['MONTHLY:25', '2027-01-03', '2027-01-25'],
    ['YEARLY:12-26', '2026-12-26', '2027-12-26'],
    ['YEARLY:2-29', '2028-02-29', '2029-02-28'],
    ['YEARLY:2-29', '2027-02-28', '2028-02-29'],
    ['DAILY/3', '2026-12-30', '2027-01-02'],
    // 한 주는 월요일에 시작하고, 그다음 한 주를 건너뛴다
    ['WEEKLY/2:1,5', '2026-12-21', '2026-12-25'],
    ['WEEKLY/2:1,5', '2026-12-25', '2027-01-04'],
    ['WEEKLY/2:7', '2026-12-27', '2027-01-10'],
    ['MONTHLY/3:31', '2026-11-30', '2027-02-28'],
    ['YEARLY/2:1-1', '2026-01-01', '2028-01-01'],
    // 늦게 끝내도 처음 정한 간격을 지킨다
    ['DAILY/3', '2026-12-20', '2026-12-29', '2026-12-26'],
    ['WEEKLY/2:6', '2026-12-05', '2027-01-02', '2026-12-26'],
  ];
  for (const [rule, date, expected, today = date] of cases) {
    assert.equal(processText(processNextDate(rule, new Date(date), new Date(today))), expected, `${rule} ${date}`);
  }
  // 서울은 UTC보다 9시간 빠르다
  assert.equal(processText(processToday(new Date('2026-12-25T15:00:00Z'))), '2026-12-26');
});

test('잘못된 값은 저장하지 않는다', async () => {
  const { cookie } = await processUser();
  for (const body of [
    {},
    { title: '  ' },
    { title: '가'.repeat(201) },
    { title: '일', date: '2026-02-30' },
    { title: '일', date: 20261225 },
    { title: '일', date: '2026-12-25', repeatRule: 'WEEKLY:8' },
    { title: '일', date: '2026-12-25', repeatRule: 'MONTHLY:32' },
    ...['DAILY:1', 'DAILY/1', 'DAILY/100', 'WEEKLY', 'YEARLY:13-1', 'YEARLY:12'].map((repeatRule) => ({
      title: '일',
      date: '2026-12-25',
      repeatRule,
    })),
    { title: '일', repeatRule: 'DAILY' },
    { title: '일', description: '가'.repeat(2001) },
    { title: '일', priority: 5 },
    { title: '일', priority: '1' },
    { title: '일', tags: '집' },
    { title: '일', tags: ['집 안'] },
    { title: '일', tags: Array.from({ length: 11 }, (_, index) => `태그${index}`) },
  ]) {
    assert.equal((await processRequest(cookie, 'POST', '', body)).status, 400, JSON.stringify(body));
  }
  const task = await processCreate(cookie, { title: '일', date: processDays(0), repeatRule: 'DAILY' });
  assert.equal((await processRequest(cookie, 'PATCH', `/${task.id}`, { date: null })).status, 400);
  assert.deepEqual(await processList(cookie), [task]);
});

test('다른 사람의 할 일은 보거나 바꿀 수 없고, 삭제하면 활동 기록도 지운다', async () => {
  const { id: userId, cookie } = await processUser();
  const other = await processUser();
  const task = await processCreate(cookie, { title: '내 할 일', userId: other.id });
  await processRequest(cookie, 'PUT', `/${task.id}/done`);

  assert.deepEqual(await processList(other.cookie), []);
  for (const [method, path] of [
    ['PATCH', ''],
    ['DELETE', ''],
    ['PUT', '/done'],
    ['DELETE', '/done'],
  ]) {
    assert.equal((await processRequest(other.cookie, method, `/${task.id}${path}`, {})).status, 404);
  }
  assert.equal((await processRequest('', 'GET')).status, 401);

  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 1);
  assert.equal((await processRequest(cookie, 'DELETE', `/${task.id}`)).status, 204);
  assert.equal(await prisma.activityEvent.count({ where: { userId } }), 0);
});

test('설명, 중요도, 태그를 저장하고 고치며, 다음 반복에도 이어진다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, {
    title: '스트레칭',
    description: ' 목과 어깨\n10분 ',
    priority: 2,
    tags: ['운동', '아침'],
    date: processDays(0),
    repeatRule: 'DAILY',
  });
  assert.equal(task.description, '목과 어깨\n10분');
  assert.deepEqual(task.tags.toSorted(), ['아침', '운동']);

  // 태그를 보내지 않으면 그대로 두고, 보내면 바꾼다
  await processRequest(cookie, 'PATCH', `/${task.id}`, { title: '아침 스트레칭' });
  assert.equal((await processList(cookie))[0].tags.length, 2);
  await processRequest(cookie, 'PATCH', `/${task.id}`, { tags: ['운동'], description: '' });

  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const next = (await processList(cookie)).find(({ id }) => id !== task.id)!;
  assert.deepEqual([next.title, next.description, next.priority, next.tags], ['아침 스트레칭', null, 2, ['운동']]);
});

test('체크리스트를 저장하고, 다음 반복에는 체크를 비워 이어 간다', async () => {
  const { cookie } = await processUser();
  const checklist = [
    { title: '여권', isDone: true },
    { title: '충전기', isDone: false },
  ];
  const task = await processCreate(cookie, { title: '짐 싸기', date: processDays(0), repeatRule: 'DAILY', checklist });
  // 보내지 않으면 그대로 둔다
  assert.deepEqual(
    (await (await processRequest(cookie, 'PATCH', `/${task.id}`, { title: '짐 챙기기' })).json()).checklist,
    checklist,
  );
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const next = (await processList(cookie)).find(({ id }) => id !== task.id)!;
  assert.deepEqual(
    next.checklist,
    checklist.map(({ title }) => ({ title, isDone: false })),
  );
  for (const wrong of [
    'x',
    [{ title: ' ', isDone: false }],
    [{ title: '가'.repeat(101), isDone: false }],
    [{ title: '여권' }],
    [null],
    Array.from({ length: 31 }, () => checklist[0]),
  ]) {
    assert.equal((await processRequest(cookie, 'PATCH', `/${task.id}`, { checklist: wrong })).status, 400);
  }
});

test('중요도 순서로 묶고, 정하지 않은 것은 맨 뒤에 둔다', async () => {
  const { cookie } = await processUser();
  for (const priority of [null, 4, 1, 3, 1]) await processCreate(cookie, { title: '일', priority });
  assert.deepEqual(
    (await processList(cookie)).map(({ priority }) => priority),
    [1, 1, 3, 4, null],
  );
});

test('태그 목록에는 내 태그만 하나씩 나온다', async () => {
  const mine = await processUser();
  const other = await processUser();
  await processCreate(mine.cookie, { title: '일', tags: ['집'] });
  await processCreate(mine.cookie, { title: '일', tags: ['집', '공부'] });
  await processCreate(other.cookie, { title: '일', tags: ['집', '비밀'] });

  assert.deepEqual(await processTags(mine.cookie), ['공부', '집']);
  assert.deepEqual(await processTags(other.cookie), ['비밀', '집']);
  assert.equal((await fetch(`${baseUrl}/api/tags`)).status, 401);
});

test('태그 이름을 바꾸거나 합치고, 삭제해도 할 일은 남는다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const processRename = (name: string, newName: unknown) =>
    fetch(`${baseUrl}/api/tags`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ name, newName }),
    });
  const processDelete = (name: string, request = cookie) =>
    fetch(`${baseUrl}/api/tags?name=${encodeURIComponent(name)}`, { method: 'DELETE', headers: { cookie: request } });
  await processCreate(cookie, { title: '달리기', tags: ['운동', '아침'] });
  const done = await processCreate(cookie, { title: '수영', tags: ['헬스'] });
  await processRequest(cookie, 'PUT', `/${done.id}/done`);
  await processCreate(other.cookie, { title: '남의 일', tags: ['운동'] });

  assert.equal((await processRename('아침', '아침/저녁')).status, 204);
  assert.deepEqual(await processTags(cookie), ['아침/저녁', '운동', '헬스']);
  // 이미 있는 이름으로 바꾸면 합친다
  assert.equal((await processRename('헬스', '운동')).status, 204);
  assert.deepEqual(await processTags(cookie), ['아침/저녁', '운동']);
  const processDone = async (tag: string) =>
    ((await (await processRequest(cookie, 'GET', `/done?tag=${encodeURIComponent(tag)}`)).json()) as { count: number }).count;
  assert.equal(await processDone('운동'), 1);
  assert.equal(await processDone('헬스'), 0);

  for (const name of ['', '두 말', '#운동', '가'.repeat(31), 1]) {
    assert.equal((await processRename('운동', name)).status, 400);
  }
  assert.equal((await processRename('없음', '새이름')).status, 404);
  assert.equal((await processDelete('아침/저녁', other.cookie)).status, 404);
  assert.equal((await processDelete('아침/저녁')).status, 204);
  assert.equal((await processDelete('운동')).status, 204);
  assert.ok((await processList(cookie)).every(({ tags }) => tags.length === 0));
  assert.deepEqual(await processTags(other.cookie), ['운동']);
});

test('시각을 저장하고, 날짜를 지우면 함께 지우며, 다음 반복에 이어 간다', async () => {
  const { cookie } = await processUser();
  const task = await processCreate(cookie, { title: '약 먹기', date: processDays(0), time: '08:30', repeatRule: 'DAILY' });
  assert.equal(task.time, '08:30');
  await processRequest(cookie, 'PUT', `/${task.id}/done`);
  const next = (await processList(cookie)).find(({ id }) => id !== task.id)!;
  assert.equal(next.time, '08:30');
  const cleared = await processRequest(cookie, 'PATCH', `/${next.id}`, { date: null, repeatRule: null });
  assert.equal(((await cleared.json()) as Task).time, null);
  for (const time of ['24:00', '8:30', 830]) {
    assert.equal((await processRequest(cookie, 'PATCH', `/${next.id}`, { time })).status, 400);
  }
});

test('할 날이 된 뒤에 날짜를 미룬 횟수만 세고, 다음 반복은 0부터 센다', async () => {
  const { cookie } = await processUser();
  const { id } = await processCreate(cookie, { title: '방 정리', date: processDays(-2) });
  const processMove = async (body: object) =>
    ((await (await processRequest(cookie, 'PATCH', `/${id}`, body)).json()) as Task).postponeCount;
  assert.equal(await processMove({ date: processDays(0) }), 1);
  assert.equal(await processMove({ title: '방 치우기' }), 1);
  assert.equal(await processMove({ date: processDays(3) }), 2);
  // 아직 오지 않은 날을 바꾸거나 앞당기거나 날짜를 지우는 것은 미룬 것이 아니다
  assert.equal(await processMove({ date: processDays(5) }), 2);
  assert.equal(await processMove({ date: processDays(0) }), 2);
  assert.equal(await processMove({ date: null }), 2);

  await processMove({ date: processDays(0), repeatRule: 'DAILY' });
  await processRequest(cookie, 'PUT', `/${id}/done`);
  assert.equal((await processList(cookie)).find((task) => task.id !== id)!.postponeCount, 0);
});

test('같은 중요도 안에서 정한 순서로 나오고, 다른 묶음으로 옮기면 맨 뒤로 간다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const [a, b, c] = [
    await processCreate(cookie, { title: 'a', priority: 2 }),
    await processCreate(cookie, { title: 'b', priority: 2, date: processDays(0), repeatRule: 'DAILY' }),
    await processCreate(cookie, { title: 'c', priority: 2 }),
  ];
  const first = await processCreate(cookie, { title: 'first', priority: 1 });
  const theirs = await processCreate(other.cookie, { title: 'theirs' });
  const processTitles = async () => (await processList(cookie)).map(({ title }) => title);

  // 다른 사람의 할 일이 섞여 있어도 내 것만 바뀐다
  const ids = [c.id, theirs.id, b.id, a.id];
  assert.equal((await processRequest(cookie, 'PUT', '/order', { ids })).status, 204);
  assert.deepEqual(await processTitles(), ['first', 'c', 'b', 'a']);
  assert.equal((await prisma.task.findUniqueOrThrow({ where: { id: theirs.id } })).sortOrder, null);

  // 새 할 일은 맨 뒤에 온다. 제목만 고치면 자리를 지킨다
  await processCreate(cookie, { title: 'new', priority: 2 });
  await processRequest(cookie, 'PATCH', `/${c.id}`, { title: 'c2' });
  assert.deepEqual(await processTitles(), ['first', 'c2', 'b', 'a', 'new']);

  // 반복으로 생긴 다음 할 일은 자리를 이어받는다
  await processRequest(cookie, 'PUT', `/${b.id}/done`);
  assert.deepEqual(await processTitles(), ['first', 'c2', 'b', 'b', 'a', 'new']);

  await processRequest(cookie, 'PUT', '/order', { ids: [first.id] });
  await processRequest(cookie, 'PATCH', `/${c.id}`, { priority: 1 });
  assert.deepEqual((await processTitles()).slice(0, 2), ['first', 'c2']);
  await processRequest(cookie, 'PUT', '/order', { ids: [c.id, first.id] });
  await processRequest(cookie, 'PATCH', `/${c.id}`, { date: processDays(1) });
  assert.deepEqual((await processTitles()).slice(0, 2), ['first', 'c2']);

  for (const body of [{}, { ids: 'a' }, { ids: ['a'] }, { ids: [1] }]) {
    assert.equal((await processRequest(cookie, 'PUT', '/order', body)).status, 400);
  }
  assert.equal((await processRequest('', 'PUT', '/order', { ids: [] })).status, 401);
});

test('오프라인에서 추가하고 끝낸 할 일은 여러 번 보내도 한 번만, 실제로 한 날로 저장한다', async () => {
  const { id: userId, cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const id = randomUUID();
  const body = { id, title: '물 주기', date: processDays(-1), repeatRule: 'DAILY', tags: ['집'] };
  const responses = await Promise.all([1, 2, 3].map(() => processRequest(cookie, 'POST', '', body)));
  for (const response of responses) {
    assert.deepEqual([response.status, ((await response.json()) as Task).id], [201, id]);
  }
  assert.equal((await processList(cookie)).length, 1);
  assert.equal((await processRequest(otherCookie, 'POST', '', body)).status, 409);

  const doneAt = `${processDays(-1)}T03:00:00.000Z`;
  assert.equal((await processRequest(cookie, 'PUT', `/${id}/done`, { doneAt: '어제' })).status, 400);
  for (let count = 0; count < 2; count++) {
    assert.equal((await processRequest(cookie, 'PUT', `/${id}/done`, { doneAt })).status, 204);
  }
  const saved = await prisma.task.findUniqueOrThrow({ where: { id }, include: { next: true } });
  assert.equal(saved.doneAt?.toISOString(), doneAt);
  assert.equal(saved.next?.date?.toISOString().slice(0, 10), processDays(1));
  const events = await prisma.activityEvent.findMany({ where: { userId, type: 'TASK' } });
  assert.deepEqual(
    events.map(({ date }) => date.toISOString().slice(0, 10)),
    [processDays(-1)],
  );

  // 기기의 시계가 빠르면 지금 한 것으로 본다
  const nextId = saved.next!.id;
  await processRequest(cookie, 'PUT', `/${nextId}/done`, { doneAt: '2999-01-01T00:00:00.000Z' });
  assert.ok((await prisma.task.findUniqueOrThrow({ where: { id: nextId } })).doneAt! <= new Date());
});
