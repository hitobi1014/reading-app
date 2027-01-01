import 'reflect-metadata';
import '../test-env.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../app.js';
import { PrismaService } from '../prisma.service.js';

const realFetch = globalThis.fetch;
const createdSubs: string[] = [];
let app: NestExpressApplication;
let baseUrl: string;

before(async () => {
  app = await createApp();
  await app.listen(0);
  baseUrl = await app.getUrl();
});

after(async () => {
  globalThis.fetch = realFetch;
  await app.get(PrismaService).user.deleteMany({ where: { providerUserId: { in: createdSubs } } });
  await app.close();
});

const processCookies = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');

const processStart = async () => {
  const response = await realFetch(`${baseUrl}/api/auth/google`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  return { url: new URL(response.headers.get('location')!), cookie: processCookies(response) };
};

// 구글 토큰 응답만 가짜로 바꾸고 나머지는 실제 서버로 로그인한다
const processLogin = async (claims: object, query: Record<string, string> = {}) => {
  const { url, cookie } = await processStart();
  globalThis.fetch = async (input) => {
    assert.equal(String(input), 'https://oauth2.googleapis.com/token');
    const payload = {
      iss: 'https://accounts.google.com',
      aud: 'test-client',
      exp: Date.now() / 1000 + 60,
      nonce: url.searchParams.get('nonce'),
      email_verified: true,
      ...claims,
    };
    return Response.json({ id_token: `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s` });
  };
  const params = new URLSearchParams({ code: 'code', state: url.searchParams.get('state')!, ...query });
  const response = await realFetch(`${baseUrl}/api/auth/google/callback?${params}`, {
    redirect: 'manual',
    headers: { cookie },
  });
  return { location: response.headers.get('location'), cookie: processCookies(response), raw: response.headers.getSetCookie() };
};

const processSub = () => {
  const sub = `test-${randomUUID()}`;
  createdSubs.push(sub);
  return sub;
};

const getMe = (cookie: string) => realFetch(`${baseUrl}/api/me`, { headers: { cookie } });

test('구글 로그인 주소에 필요한 값이 들어 있다', async () => {
  const { url } = await processStart();
  assert.equal(url.host, 'accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:5173/api/auth/google/callback');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
});

test('관리자 이메일은 관리자로 가입되고, 다시 로그인해도 계정이 하나다', async () => {
  const sub = processSub();
  const first = await processLogin({ sub, email: 'admin@example.com', name: '민준' });
  assert.equal(first.location, 'http://localhost:5173/');
  assert.match(first.raw.find((cookie) => cookie.startsWith('session='))!, /HttpOnly; SameSite=Lax/);

  const user = await app.get(PrismaService).user.findFirstOrThrow({ where: { providerUserId: sub } });
  const me = await getMe(first.cookie);
  const { newFeedbackCount, ...rest } = (await me.json()) as { newFeedbackCount: number };
  assert.equal(typeof newFeedbackCount, 'number');
  assert.deepEqual(rest, {
    id: user.id,
    nickname: '민준',
    role: 'ADMIN',
    themeColor: 'GREEN',
    themeMode: 'SYSTEM',
    defaultFormat: 'PAPER',
    doneFeedbackCount: 0,
  });

  // 구글 이름은 가입할 때만 가져오므로, 바꾼 닉네임은 다시 로그인해도 그대로다
  await app.get(PrismaService).user.update({ where: { id: user.id }, data: { nickname: '너구리' } });
  await processLogin({ sub, email: 'changed@example.com', name: '구글 이름' });
  assert.equal((await app.get(PrismaService).user.findUniqueOrThrow({ where: { id: user.id } })).nickname, '너구리');
  assert.equal(await app.get(PrismaService).user.count({ where: { providerUserId: sub } }), 1);
  // 독서 습관은 가입할 때 한 번만 만든다
  assert.equal(await app.get(PrismaService).habit.count({ where: { user: { providerUserId: sub }, isReading: true } }), 1);
});

test('초대받지 않은 계정과 확인되지 않은 관리자 이메일은 가입되지 않는다', async () => {
  for (const claims of [
    { email: 'stranger@example.com' },
    { email: 'admin@example.com', email_verified: false },
    {},
  ]) {
    const sub = processSub();
    const { location, cookie } = await processLogin({ sub, ...claims });
    assert.equal(location, 'http://localhost:5173/?login=invite_required');
    assert.equal((await getMe(cookie)).status, 401);
    assert.equal(await app.get(PrismaService).user.count({ where: { providerUserId: sub } }), 0);
  }
});

test('요청과 다른 state, nonce, 앱의 토큰은 거절한다', async () => {
  const claims = { sub: processSub(), email: 'admin@example.com' };
  assert.match((await processLogin(claims, { state: 'other' })).location!, /login=expired$/);
  assert.match((await processLogin({ ...claims, nonce: 'other' })).location!, /login=failed$/);
  assert.match((await processLogin({ ...claims, aud: 'other' })).location!, /login=failed$/);
  assert.match((await processLogin({ ...claims, exp: 1 })).location!, /login=failed$/);
});

test('구글 화면에서 취소하면 취소로 알려 준다', async () => {
  const { location } = await processLogin({}, { error: 'access_denied' });
  assert.match(location!, /login=cancelled$/);
});

test('고친 쿠키와 다른 용도의 쿠키로는 로그인되지 않는다', async () => {
  const { cookie } = await processLogin({ sub: processSub(), email: 'admin@example.com' });
  const session = cookie.split('; ').find((value) => value.startsWith('session='))!;
  assert.equal((await getMe(session)).status, 200);
  const last = session.at(-2) === 'A' ? 'B' : 'A';
  assert.equal((await getMe(`${session.slice(0, -2)}${last}${session.at(-1)}`)).status, 401);

  const { cookie: oauthCookie } = await processStart();
  assert.equal((await getMe(oauthCookie.replace('oauth=', 'session='))).status, 401);
  assert.equal((await getMe('session=broken')).status, 401);
  assert.equal((await getMe('')).status, 401);
});

test('로그아웃하면 로그인 쿠키를 지운다', async () => {
  const response = await realFetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
  assert.equal(response.status, 204);
  assert.match(response.headers.getSetCookie()[0], /^session=; Path=\/api; Expires=Thu, 01 Jan 1970/);
});
