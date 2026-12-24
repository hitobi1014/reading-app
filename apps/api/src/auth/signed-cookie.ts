import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

// session: 로그인 상태, oauth: 구글에 다녀오는 동안만 쓰는 확인값, signup: 초대 코드를 확인받은 가입 자격
const COOKIES = {
  session: { path: '/api', maxAge: 90 * DAY },
  oauth: { path: '/api/auth', maxAge: 10 * MINUTE },
  signup: { path: '/api/auth', maxAge: 10 * MINUTE },
};

type CookieName = keyof typeof COOKIES;

// 이름까지 서명해서 한 쿠키의 값을 다른 쿠키로 바꿔 쓰지 못하게 한다
const processSignature = (name: CookieName, body: string) => {
  return createHmac('sha256', process.env.COOKIE_SECRET!).update(`${name}.${body}`).digest('base64url');
};

const processCookieOptions = (name: CookieName) => {
  return {
    path: COOKIES[name].path,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.APP_URL!.startsWith('https://'),
  };
};

export const processSetCookie = (res: Response, name: CookieName, value: object) => {
  const { maxAge } = COOKIES[name];
  const body = Buffer.from(JSON.stringify({ value, expiresAt: Date.now() + maxAge })).toString('base64url');
  res.cookie(name, `${body}.${processSignature(name, body)}`, { ...processCookieOptions(name), maxAge });
};

export const processClearCookie = (res: Response, name: CookieName) => {
  res.clearCookie(name, processCookieOptions(name));
};

export const processReadCookie = <T>(req: Request, name: CookieName): T | null => {
  const raw = req.headers.cookie
    ?.split('; ')
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  const [body, signature] = raw?.split('.') ?? [];
  if (!body || !signature) return null;

  const expected = Buffer.from(processSignature(name, body));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  const { value, expiresAt } = JSON.parse(Buffer.from(body, 'base64url').toString());
  return expiresAt > Date.now() ? value : null;
};
