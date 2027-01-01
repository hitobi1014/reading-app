import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, type ECDH, hkdfSync, randomBytes, randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import type { Response as ExpressResponse } from 'express';
import { generateVAPIDKeys } from 'web-push';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { processSetCookie } from '../auth/signed-cookie.js';
import { processReadingHabit } from '../habits/reading-habit.js';
import { PrismaService } from '../prisma.service.js';
import { DAY, processToday, processWeekStart } from '../tasks/task-date.js';

const realFetch = globalThis.fetch;
const createdUserIds: string[] = [];
let app: NestExpressApplication;
let prisma: PrismaService;
let baseUrl: string;
/** 알림 서버로 보낸 요청 */
let sent: { url: string; body: Buffer }[];
/** 받은 알림을 풀 열쇠. 기기의 주소로 찾는다 */
const deviceKeys = new Map<string, { curve: ECDH; auth: Buffer }>();
let pushStatus: number;

before(async () => {
  const { publicKey, privateKey } = generateVAPIDKeys();
  Object.assign(process.env, { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey });
  app = await createApp();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

beforeEach(() => {
  sent = [];
  pushStatus = 201;
  globalThis.fetch = async (input, init) => {
    sent.push({ url: String(input), body: Buffer.from(init!.body as Uint8Array) });
    return new Response(null, { status: pushStatus });
  };
});

after(async () => {
  globalThis.fetch = realFetch;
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

const processDevice = () => {
  const curve = createECDH('prime256v1');
  const auth = randomBytes(16);
  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  const p256dh = curve.generateKeys('base64url');
  deviceKeys.set(endpoint, { curve, auth });
  return { endpoint, keys: { p256dh, auth: auth.toString('base64url') } };
};

/** 그 기기가 받은 알림들. 브라우저가 하는 것처럼 암호를 푼다 (RFC 8291) */
const processReceived = (endpoint: string): { title: string; body: string; url?: string }[] => {
  const { curve, auth } = deviceKeys.get(endpoint)!;
  return sent
    .filter(({ url }) => url === endpoint)
    .map(({ body }) => {
      const salt = body.subarray(0, 16);
      const sender = body.subarray(21, 21 + body[20]);
      const content = body.subarray(21 + body[20]);
      const info = Buffer.concat([Buffer.from('WebPush: info\0'), curve.getPublicKey(), sender]);
      const secret = Buffer.from(hkdfSync('sha256', curve.computeSecret(sender), auth, info, 32));
      const key = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16));
      const nonce = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12));
      const decipher = createDecipheriv('aes-128-gcm', key, nonce).setAuthTag(content.subarray(-16));
      const text = Buffer.concat([decipher.update(content.subarray(0, -16)), decipher.final()]).toString();
      // 끝에 붙은 구분 바이트를 뗀다
      return JSON.parse(text.slice(0, text.lastIndexOf('}') + 1));
    });
};

const request = (method: string, cookie: string, body?: object) =>
  realFetch(`${baseUrl}/api/push`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processSend = (secret = 'test-push-secret') =>
  realFetch(`${baseUrl}/api/push/send`, { method: 'POST', headers: { 'x-push-secret': secret } });

/** 알림을 켜고, 알릴 시각이 이미 지난 것으로 만든다 */
const processReadyUser = async () => {
  const user = await processUser();
  const device = processDevice();
  assert.equal((await request('PUT', user.cookie, { ...device, remindAt: '21:00' })).status, 204);
  await prisma.user.update({ where: { id: user.id }, data: { remindAt: '00:00', remindedOn: null } });
  sent = [];
  return { ...user, device };
};

const processSentTo = (endpoint: string) => processReceived(endpoint).length;

const processTest = (cookie: string, endpoint: string) =>
  realFetch(`${baseUrl}/api/push/test`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  });

test('알림을 켜면 확인 알림이 오고, 시각만 바꾸면 다시 오지 않는다', async () => {
  const { cookie } = await processUser();
  const device = processDevice();
  assert.deepEqual(await (await request('GET', cookie)).json(), {
    publicKey: process.env.VAPID_PUBLIC_KEY,
    remindAt: null,
    endpoints: [],
  });
  assert.equal((await request('PUT', cookie, { ...device, remindAt: '21:00' })).status, 204);
  assert.equal((await request('PUT', cookie, { ...device, remindAt: '08:31' })).status, 204);
  assert.equal(processSentTo(device.endpoint), 1);
  const { remindAt, endpoints } = (await (await request('GET', cookie)).json()) as { remindAt: string; endpoints: string[] };
  assert.equal(remindAt, '08:31');
  assert.deepEqual(endpoints, [device.endpoint]);

  assert.equal((await request('DELETE', cookie, { endpoint: device.endpoint })).status, 204);
  assert.deepEqual(((await (await request('GET', cookie)).json()) as { endpoints: string[] }).endpoints, []);
});

test('끊긴 알림을 앱이 다시 이으면 확인 알림 없이 켜진다', async () => {
  const { cookie } = await processUser();
  const device = processDevice();
  assert.equal((await request('PUT', cookie, { ...device, remindAt: '21:00', isRenewed: true })).status, 204);
  assert.equal(processSentTo(device.endpoint), 0);
  assert.deepEqual(((await (await request('GET', cookie)).json()) as { endpoints: string[] }).endpoints, [device.endpoint]);
});

test('이미 지난 시각을 고르면 오늘은 알리지 않는다', async () => {
  const { id, cookie } = await processUser();
  await request('PUT', cookie, { ...processDevice(), remindAt: '00:00' });
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).remindedOn?.getTime(), processToday().getTime());
});

test('같은 기기에서 다른 사람이 켜면 그 사람의 알림만 온다', async () => {
  const [first, second] = [await processUser(), await processUser()];
  const device = processDevice();
  await request('PUT', first.cookie, { ...device, remindAt: '21:00' });
  await request('PUT', second.cookie, { ...device, remindAt: '21:00' });
  assert.equal((await prisma.pushDevice.findUniqueOrThrow({ where: { endpoint: device.endpoint } })).userId, second.id);

  // 남의 기기는 끌 수 없다
  await request('DELETE', first.cookie, { endpoint: device.endpoint });
  assert.equal(await prisma.pushDevice.count({ where: { endpoint: device.endpoint } }), 1);
});

test('남은 일이 있으면 하루에 한 번만 알린다', async () => {
  const { id, device } = await processReadyUser();
  await prisma.task.create({ data: { userId: id, title: '빨래', date: processToday() } });
  const responses = await Promise.all([processSend(), processSend()]);
  assert.deepEqual(
    responses.map(({ status }) => status),
    [204, 204],
  );
  await processSend();
  assert.equal(processSentTo(device.endpoint), 1);
});

test('끝내지 못한 할 일을 지난 것부터 번호를 매겨 한 줄씩 제목과 날짜로 적는다', async () => {
  const { id, device } = await processReadyUser();
  await prisma.habit.create({ data: { ...processReadingHabit(), userId: id } });
  const today = processToday();
  await prisma.task.createMany({
    data: [
      { userId: id, title: '빨래', date: today },
      { userId: id, title: '가'.repeat(40), date: new Date('2026-03-02') },
      { userId: id, title: '책 반납', date: new Date('2026-03-01') },
    ],
  });
  await processSend();
  assert.deepEqual(processReceived(device.endpoint), [
    { title: '남은 할 일 3개', body: `1. 책 반납 · 3월 1일 (일)\n2. ${'가'.repeat(30)}… · 3월 2일 (월)\n3. 빨래 · 오늘\n• 독서 · 오늘` },
  ]);
});

test('할 일이 많으면 다섯 개만 적고 나머지는 수로 적는다', async () => {
  const { id, device } = await processReadyUser();
  await prisma.task.createMany({
    data: Array.from({ length: 7 }, (_, index) => ({
      userId: id,
      title: `일 ${index}`,
      date: new Date(`2026-03-0${index + 1}`),
    })),
  });
  await processSend();
  const [{ title, body }] = processReceived(device.endpoint);
  assert.equal(title, '남은 할 일 7개');
  assert.equal(body.split('\n').length, 6);
  assert.match(body, /^1\. 일 0 .*\n5\. 일 4 .*\n그 밖에 2개$/s);
});

test('끝낸 일, 앞으로 할 일, 습관만 있으면 알리지 않는다', async () => {
  const { id, device } = await processReadyUser();
  const today = processToday();
  await prisma.task.createMany({
    data: [
      { userId: id, title: '끝낸 일', date: today, doneAt: new Date() },
      { userId: id, title: '내일 할 일', date: new Date(today.getTime() + DAY) },
      { userId: id, title: '보관함' },
    ],
  });
  await prisma.habit.create({
    data: {
      userId: id,
      title: '스트레칭',
      startOn: today,
      targets: { create: { weekStartOn: processWeekStart(today), frequency: 'DAYS', weekdays: [1, 2, 3, 4, 5, 6, 7] } },
    },
  });
  await processSend();
  assert.equal(processSentTo(device.endpoint), 0);
});

test('할 일이 없고 오늘 읽지 않았으면 독서만 알리고, 읽었으면 알리지 않는다', async () => {
  const [reader, done] = [await processReadyUser(), await processReadyUser()];
  await prisma.habit.create({ data: { ...processReadingHabit(), userId: reader.id } });
  await prisma.habit.create({
    data: { ...processReadingHabit(), userId: done.id, logs: { create: { date: processToday() } } },
  });
  await processSend();
  assert.equal(processReceived(reader.device.endpoint)[0].title, '독서');
  assert.equal(processSentTo(done.device.endpoint), 0);
});

test('디데이는 할 일 아래에 한 줄씩 적고, 할 일을 다 끝낸 날에도 알린다', async () => {
  const [busy, free, both] = [await processReadyUser(), await processReadyUser(), await processReadyUser()];
  const today = processToday();
  const tomorrow = new Date(today.getTime() + DAY);
  const hundredDaysAgo = new Date(today.getTime() - 100 * DAY);
  await prisma.task.create({ data: { userId: busy.id, title: '짐 싸기', date: today } });
  await prisma.dday.createMany({
    data: [
      { userId: busy.id, kind: 'UPCOMING', title: '제주 여행', date: tomorrow },
      { userId: busy.id, kind: 'UPCOMING', title: '시험', date: new Date(today.getTime() + 2 * DAY) },
      { userId: free.id, kind: 'SINCE', title: '헬스', date: hundredDaysAgo, ending: 'START' },
      { userId: both.id, kind: 'SINCE', title: '헬스', date: hundredDaysAgo, ending: 'START' },
      { userId: both.id, kind: 'UPCOMING', title: '이사', date: today },
    ],
  });
  await processSend();
  assert.deepEqual(
    [busy, free, both].map(({ device }) => processReceived(device.endpoint)),
    [
      [{ title: '남은 할 일 1개', body: '1. 짐 싸기 · 오늘\n• 제주 여행 · 내일이에요' }],
      [{ title: '헬스', body: '오늘로 100일을 채웠어요.' }],
      [{ title: '디데이 2개', body: '• 헬스 · 오늘로 100일을 채웠어요\n• 이사 · 드디어 오늘이에요' }],
    ],
  );
});

test('테스트 알림은 바로 오고, 정한 시각의 알림도 그대로 온다', async () => {
  const [user, other] = [await processReadyUser(), await processReadyUser()];
  const { endpoint } = user.device;
  assert.equal((await processTest(user.cookie, endpoint)).status, 204);
  assert.equal(processReceived(endpoint)[0].title, '테스트 알림이에요');

  await prisma.task.create({ data: { userId: user.id, title: '빨래', date: processToday() } });
  assert.equal((await processTest(user.cookie, endpoint)).status, 204);
  await processSend();
  assert.deepEqual(
    processReceived(endpoint).map(({ body }) => body),
    ['지금은 남은 할 일이 없어요. 이런 날에는 알림이 오지 않아요.', '1. 빨래 · 오늘', '1. 빨래 · 오늘'],
  );

  assert.equal((await processTest('', endpoint)).status, 401);
  assert.equal((await processTest(other.cookie, endpoint)).status, 404);
  pushStatus = 503;
  assert.equal((await processTest(user.cookie, endpoint)).status, 502);
});

test('아직 시각이 되지 않았으면 알리지 않는다', async () => {
  const { id, device } = await processReadyUser();
  await prisma.user.update({ where: { id }, data: { remindAt: '24:00' } });
  await prisma.task.create({ data: { userId: id, title: '빨래', date: processToday() } });
  await processSend();
  assert.equal(processSentTo(device.endpoint), 0);
});

test('알림을 끈 기기는 지우고, 알림 서버의 일시적인 문제면 남겨 둔다', async () => {
  const [gone, busy] = [await processReadyUser(), await processReadyUser()];
  const count = (endpoint: string) => prisma.pushDevice.count({ where: { endpoint } });
  await prisma.task.create({ data: { userId: gone.id, title: '빨래', date: processToday() } });
  pushStatus = 410;
  await processSend();
  assert.equal(await count(gone.device.endpoint), 0);

  await prisma.user.update({ where: { id: busy.id }, data: { remindedOn: null } });
  await prisma.task.create({ data: { userId: busy.id, title: '빨래', date: processToday() } });
  pushStatus = 503;
  await processSend();
  assert.equal(processSentTo(busy.device.endpoint), 1);
  assert.equal(await count(busy.device.endpoint), 1);
});

test('비밀값이 틀리면 보내지 않고, 로그인하지 않으면 켤 수 없다', async () => {
  assert.equal((await processSend('wrong')).status, 401);
  assert.equal((await processSend('test-push-secreT')).status, 401);
  assert.equal((await request('GET', '')).status, 401);
  assert.equal((await request('PUT', '', { ...processDevice(), remindAt: '21:00' })).status, 401);
});

test('올바르지 않은 시각과 기기 주소는 받지 않는다', async () => {
  const { cookie } = await processUser();
  const device = processDevice();
  for (const change of [
    { remindAt: '21:60' },
    { remindAt: '24:00' },
    { endpoint: 'https://localhost/send' },
    { endpoint: 'http://fcm.googleapis.com/send' },
    { endpoint: 'https://fcm.googleapis.com.example.com/send' },
    { keys: { p256dh: 'x', auth: 'y' } },
    { keys: null },
  ]) {
    assert.equal((await request('PUT', cookie, { ...device, remindAt: '21:00', ...change })).status, 400, JSON.stringify(change));
  }
  assert.equal(sent.length, 0);
});

test('의견을 보내면 관리자의 기기에만 바로 알린다', async () => {
  const [admin, member] = [await processReadyUser(), await processReadyUser()];
  await prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
  const processFeedback = (content: string) =>
    realFetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { cookie: member.cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'BUG', content }),
    });
  assert.equal((await processFeedback('표지를 누르면 흰 화면이 나와요')).status, 201);
  assert.deepEqual(processReceived(admin.device.endpoint), [
    { title: '지은 님이 버그를 알려 줬어요', body: '표지를 누르면 흰 화면이 나와요', url: '/admin' },
  ]);
  assert.equal(processSentTo(member.device.endpoint), 0);

  // 알림을 보내지 못해도 의견은 남는다
  pushStatus = 503;
  assert.equal((await processFeedback('가'.repeat(1000))).status, 201);
  assert.equal(processReceived(admin.device.endpoint)[1].body, `${'가'.repeat(200)}…`);
  assert.equal(await prisma.feedback.count({ where: { userId: member.id } }), 2);
});

test('정한 시각이 되면 그 할 일만 한 번 알리고, 끝냈거나 시각이 많이 지난 것은 알리지 않는다', async (t) => {
  const { id: userId, cookie, device } = await processReadyUser();
  // 하루에 한 번 모아 알리는 것과 섞이지 않게 한다
  await prisma.user.update({ where: { id: userId }, data: { remindedOn: processToday() } });
  const now = processToday().getTime() + 15 * 60 * 60 * 1000 - 9 * 60 * 60 * 1000 + 5 * 60 * 1000;
  t.mock.timers.enable({ apis: ['Date'], now });
  const date = processToday();
  await prisma.task.createMany({
    data: [
      { userId, title: '치과', date, time: '15:00' },
      { userId, title: '아직 멀었음', date, time: '15:06' },
      { userId, title: '너무 늦음', date, time: '14:54' },
      { userId, title: '끝낸 일', date, time: '15:00', doneAt: new Date() },
      { userId, title: '내일 일', date: new Date(date.getTime() + DAY), time: '15:00' },
    ],
  });
  // 지난 시각으로 새로 저장한 것도 알리지 않는다
  const saved = await realFetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ title: '방금 저장', date: date.toISOString().slice(0, 10), time: '15:03' }),
  });
  assert.equal(saved.status, 201);
  await Promise.all([processSend(), processSend()]);
  await processSend();
  assert.deepEqual(processReceived(device.endpoint), [{ title: '치과', body: '오후 3:00에 하기로 한 일이에요.', url: '/' }]);

  // 시각을 뒤로 옮기면 그때 다시 알린다
  const { id } = await prisma.task.findFirstOrThrow({ where: { userId, title: '치과' } });
  await realFetch(`${baseUrl}/api/tasks/${id}`, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ time: '15:30' }),
  });
  t.mock.timers.setTime(now + 25 * 60 * 1000);
  await processSend();
  assert.equal(processSentTo(device.endpoint), 2);
});

test('의견을 반영하면 보낸 사람의 기기에 소식 주소와 함께 한 번만 알린다', async () => {
  const { id: userId, device } = await processReadyUser();
  const admin = await processUser();
  await prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
  const { id } = await prisma.feedback.create({ data: { userId, type: 'IDEA', content: '사진으로 입력' } });
  const processDone = () =>
    realFetch(`${baseUrl}/api/admin/feedback/${id}`, {
      method: 'PUT',
      headers: { cookie: admin.cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'DONE', updateId: 'inbody-image' }),
    });
  assert.equal((await processDone()).status, 204);
  assert.equal((await processDone()).status, 204);
  assert.deepEqual(processReceived(device.endpoint), [
    { title: '보내 준 의견을 반영했어요', body: '사진으로 입력', url: '/updates/inbody-image' },
  ]);
});
