import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { createECDH, randomBytes, randomUUID } from 'node:crypto';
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
/** 알림 서버로 보낸 요청의 주소와 크기 */
let sent: { url: string; size: number }[];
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
    sent.push({ url: String(input), size: (init!.body as Uint8Array).length });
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
  return {
    endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`,
    keys: { p256dh: curve.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') },
  };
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

const processSentTo = (endpoint: string) => sent.filter(({ url }) => url === endpoint).length;

test('알림을 켜면 확인 알림이 오고, 시각만 바꾸면 다시 오지 않는다', async () => {
  const { cookie } = await processUser();
  const device = processDevice();
  assert.deepEqual(await (await request('GET', cookie)).json(), {
    publicKey: process.env.VAPID_PUBLIC_KEY,
    remindAt: null,
    endpoints: [],
  });
  assert.equal((await request('PUT', cookie, { ...device, remindAt: '21:00' })).status, 204);
  assert.equal((await request('PUT', cookie, { ...device, remindAt: '07:30' })).status, 204);
  assert.equal(processSentTo(device.endpoint), 1);
  const { remindAt, endpoints } = (await (await request('GET', cookie)).json()) as { remindAt: string; endpoints: string[] };
  assert.equal(remindAt, '07:30');
  assert.deepEqual(endpoints, [device.endpoint]);

  assert.equal((await request('DELETE', cookie, { endpoint: device.endpoint })).status, 204);
  assert.deepEqual(((await (await request('GET', cookie)).json()) as { endpoints: string[] }).endpoints, []);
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

test('오늘 한 일이거나 다른 날의 일이면 알리지 않는다', async () => {
  const { id, device } = await processReadyUser();
  const today = processToday();
  const tomorrow = new Date(today.getTime() + DAY);
  await prisma.task.createMany({
    data: [
      { userId: id, title: '끝낸 일', date: today, doneAt: new Date() },
      { userId: id, title: '내일 할 일', date: tomorrow },
      { userId: id, title: '보관함' },
    ],
  });
  const target = { weekStartOn: processWeekStart(today) };
  const habit = { userId: id, startOn: today };
  await prisma.habit.create({
    data: {
      ...habit,
      title: '한 습관',
      targets: { create: { ...target, frequency: 'DAYS', weekdays: [1, 2, 3, 4, 5, 6, 7] } },
      logs: { create: { date: today } },
    },
  });
  await prisma.habit.create({
    data: {
      ...habit,
      title: '쉬는 습관',
      targets: { create: { ...target, frequency: 'DAYS', weekdays: [1, 2, 3, 4, 5, 6, 7], isPaused: true } },
    },
  });
  await prisma.habit.create({
    data: {
      ...habit,
      title: '오늘이 아닌 습관',
      targets: { create: { ...target, frequency: 'DAYS', weekdays: [tomorrow.getUTCDay() || 7] } },
    },
  });
  await processSend();
  assert.equal(processSentTo(device.endpoint), 0);
});

test('오늘 읽지 않았으면 독서를 알리고, 덜 채운 습관도 남은 것으로 본다', async () => {
  const [reader, drinker] = [await processReadyUser(), await processReadyUser()];
  await prisma.habit.create({ data: { ...processReadingHabit(), userId: reader.id } });
  const today = processToday();
  await prisma.habit.create({
    data: {
      userId: drinker.id,
      title: '물 마시기',
      startOn: today,
      targets: { create: { weekStartOn: processWeekStart(today), frequency: 'INTERVAL', intervalDays: 3, dailyAmount: 8 } },
      logs: { create: { date: today, amount: 3 } },
    },
  });
  await processSend();
  assert.equal(processSentTo(reader.device.endpoint), 1);
  assert.equal(processSentTo(drinker.device.endpoint), 1);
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
    { remindAt: '21:10' },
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
