import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { PrismaService } from '../prisma.service.js';

type Invite = { id: string; code: string; memo: string | null; expiresAt: string; usedAt: string | null; usedByUser: { nickname: string } | null };

const realFetch = globalThis.fetch;
const createdSubs: string[] = [];
const createdInviteIds: string[] = [];
let app: NestExpressApplication;
let prisma: PrismaService;
let baseUrl: string;
let adminCookie: string;

before(async () => {
  app = await createApp();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
  adminCookie = (await processLogin({ sub: processSub(), email: 'admin@example.com' })).cookie;
});

after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { providerUserId: { in: createdSubs } } });
  await prisma.inviteCode.deleteMany({ where: { id: { in: createdInviteIds } } });
  await app.close();
});

const processCookies = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');

const processSub = () => {
  const sub = `test-${randomUUID()}`;
  createdSubs.push(sub);
  return sub;
};

// 구글 토큰 응답만 가짜로 바꾸고 나머지는 실제 서버로 로그인한다
const processLogin = async (claims: object, signupCookie = '') => {
  const start = await realFetch(`${baseUrl}/api/auth/google`, { redirect: 'manual' });
  const { searchParams } = new URL(start.headers.get('location')!);
  // 동시에 로그인하는 테스트가 있어 nonce를 인증 코드로 돌려받아 구분한다
  globalThis.fetch = async (_input, init) => {
    const payload = {
      iss: 'https://accounts.google.com',
      aud: 'test-client',
      exp: Date.now() / 1000 + 60,
      email_verified: true,
      ...JSON.parse((init!.body as URLSearchParams).get('code')!),
    };
    return Response.json({ id_token: `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s` });
  };
  const params = new URLSearchParams({
    code: JSON.stringify({ nonce: searchParams.get('nonce'), ...claims }),
    state: searchParams.get('state')!,
  });
  const response = await realFetch(`${baseUrl}/api/auth/google/callback?${params}`, {
    redirect: 'manual',
    headers: { cookie: [processCookies(start), signupCookie].filter(Boolean).join('; ') },
  });
  return { location: response.headers.get('location')!, cookie: processCookies(response) };
};

const processAdmin = (method: string, path = '', cookie = adminCookie, body?: object) =>
  realFetch(`${baseUrl}/api/admin/invites${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processInvite = async (memo?: string) => {
  const response = await processAdmin('POST', '', adminCookie, { memo });
  assert.equal(response.status, 201);
  const invite = (await response.json()) as Invite;
  createdInviteIds.push(invite.id);
  return invite;
};

const processVerify = (code: unknown, ip = '192.0.2.1') =>
  realFetch(`${baseUrl}/api/invites/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': ip },
    body: JSON.stringify({ code }),
  });

test('확인된 코드로 가입하고, 같은 코드는 다시 쓸 수 없다', async () => {
  const invite = await processInvite(' 이주빈 ');
  assert.equal(invite.memo, '이주빈');
  const hoursLeft = (Date.parse(invite.expiresAt) - Date.now()) / 3_600_000;
  assert.ok(hoursLeft > 23.99 && hoursLeft <= 24);

  const verified = await processVerify(` ${invite.code.toLowerCase().replace(/(.{4})(?=.)/g, '$1-')} `);
  assert.equal(verified.status, 204);

  const { location, cookie } = await processLogin({ sub: processSub(), name: '지은' }, processCookies(verified));
  assert.equal(location, 'http://localhost:5173/');
  const me = await realFetch(`${baseUrl}/api/me`, { headers: { cookie } });
  const { id: userId, ...profile } = (await me.json()) as Record<string, string>;
  assert.ok(userId);
  assert.deepEqual(profile, {
    nickname: '지은',
    role: 'MEMBER',
    themeColor: 'GREEN',
    themeMode: 'SYSTEM',
    defaultFormat: 'PAPER',
    doneFeedbackCount: 0,
  });

  const saved = ((await (await processAdmin('GET')).json()) as Invite[]).find(({ id }) => id === invite.id)!;
  assert.ok(saved.usedAt);
  assert.equal(saved.usedByUser?.nickname, '지은');
  assert.equal((await processVerify(invite.code)).status, 400);
  assert.equal((await processAdmin('DELETE', `/${invite.id}`)).status, 409);
});

test('한 코드로 두 사람이 동시에 가입하면 한 사람만 가입된다', async () => {
  const signupCookie = processCookies(await processVerify((await processInvite()).code));
  const subs = [processSub(), processSub()];
  const results = await Promise.all(subs.map((sub) => processLogin({ sub }, signupCookie)));
  assert.deepEqual(results.map(({ location }) => location).sort(), [
    'http://localhost:5173/',
    'http://localhost:5173/?login=invite_unavailable',
  ]);
  assert.equal(await prisma.user.count({ where: { providerUserId: { in: subs } } }), 1);
  assert.equal(await prisma.habit.count({ where: { user: { providerUserId: { in: subs } }, isReading: true } }), 1);
});

test('이미 가입한 사람이 로그인하면 확인된 코드를 쓰지 않는다', async () => {
  const sub = processSub();
  await processLogin({ sub }, processCookies(await processVerify((await processInvite()).code)));
  const invite = await processInvite();
  const { location } = await processLogin({ sub }, processCookies(await processVerify(invite.code)));
  assert.equal(location, 'http://localhost:5173/');
  assert.equal((await prisma.inviteCode.findUniqueOrThrow({ where: { id: invite.id } })).usedAt, null);
});

test('취소하거나 기간이 지난 코드로는 가입할 수 없다', async () => {
  const revoked = await processInvite();
  const signupCookie = processCookies(await processVerify(revoked.code));
  assert.equal((await processAdmin('DELETE', `/${revoked.id}`)).status, 204);
  assert.equal((await processVerify(revoked.code)).status, 400);
  // 코드를 확인받은 뒤에 취소된 경우
  assert.match((await processLogin({ sub: processSub() }, signupCookie)).location, /login=invite_unavailable$/);

  const expired = await processInvite();
  const expiredCookie = processCookies(await processVerify(expired.code));
  await prisma.inviteCode.update({ where: { id: expired.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await processVerify(expired.code)).status, 400);
  // 코드를 확인받은 뒤에 기간이 지난 경우
  assert.match((await processLogin({ sub: processSub() }, expiredCookie)).location, /login=invite_unavailable$/);
});

test('메모는 비워도 되고 50자를 넘을 수 없다', async () => {
  assert.equal((await processInvite()).memo, null);
  assert.equal((await processInvite('  ')).memo, null);
  assert.equal((await processAdmin('POST', '', adminCookie, { memo: '가'.repeat(51) })).status, 400);
  assert.equal((await processAdmin('POST', '', adminCookie, { memo: 1 })).status, 400);
});

test('초대 코드 관리는 관리자만 할 수 있다', async () => {
  const signupCookie = processCookies(await processVerify((await processInvite()).code));
  const { cookie: memberCookie } = await processLogin({ sub: processSub() }, signupCookie);
  const { id } = await processInvite();
  for (const [method, path] of [['GET', ''], ['POST', ''], ['DELETE', `/${id}`]]) {
    assert.equal((await processAdmin(method, path, memberCookie)).status, 403);
    assert.equal((await processAdmin(method, path, '')).status, 401);
  }
  assert.equal((await prisma.inviteCode.findUniqueOrThrow({ where: { id } })).revokedAt, null);
});

test('다섯 번 틀리면 10분 동안 맞는 코드도 받지 않는다', async (t) => {
  const { code } = await processInvite();
  assert.equal((await processVerify(code)).status, 204);
  const statuses = [];
  for (const wrong of ['', null, { contains: 'A' }, 'WRONG', 'WRONG']) statuses.push((await processVerify(wrong)).status);
  assert.deepEqual(statuses, [400, 400, 400, 400, 429]);
  assert.equal((await processVerify(code)).status, 429);
  assert.equal((await processVerify(code, '192.0.2.2')).status, 204);

  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 10 * 60 * 1000 });
  assert.equal((await processVerify(code)).status, 204);
});
