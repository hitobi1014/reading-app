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
import { processMonths } from './career-months.js';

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
  };
};

const processDay = (days: number) => new Date(processToday().getTime() + days * DAY).toISOString().slice(0, 10);
const CAREER = { company: '새봄테크', employment: 'FULL_TIME', role: '백엔드 개발', startOn: '2021-02-01', endOn: '2023-04-30' };
const WORK = { title: '카드사 API', startOn: '2021-04-01', endOn: '2022-01-31' };

type Careers = {
  months: number;
  skills: { name: string; months: number }[];
  careers: {
    id: string;
    company: string;
    endOn: string | null;
    months: number;
    works: { id: string; title: string; startOn: string; endOn: string | null; dueOn: string; months: number; skills: string[] }[];
    logs: { id: string; workId: string | null; title: string; date: string; result: string | null; isInResume: boolean }[];
  }[];
};
const processLoad = async (request: (method: string, path: string) => Promise<Response>) =>
  (await (await request('GET', '/careers')).json()) as Careers;

test('기간은 끝난 날까지 달력으로 세고, 겹친 날은 한 번만 센다', () => {
  const today = new Date('2026-12-31');
  const processCount = (...periods: [string, string | null][]) =>
    processMonths(periods.map(([startOn, endOn]) => ({ startOn: new Date(startOn), endOn: endOn ? new Date(endOn) : null })), today);
  assert.equal(processCount(), 0);
  assert.equal(processCount(['2021-02-01', '2023-04-30']), 27);
  assert.equal(processCount(['2026-12-31', null]), 0);
  assert.equal(processCount(['2026-12-01', null]), 1);
  // 겹친 기간과 바로 이어진 기간
  assert.equal(processCount(['2024-01-01', '2024-06-30'], ['2024-04-01', '2024-09-30']), 9);
  assert.equal(processCount(['2024-01-01', '2024-06-15'], ['2024-06-16', '2024-09-30']), 9);
  // 한 달이 안 되는 날은 모아서 30일마다 한 달로 센다
  assert.equal(processCount(['2024-01-01', '2024-01-15'], ['2024-03-01', '2024-03-15']), 1);
  assert.equal(processCount(['2024-01-01', '2024-01-15'], ['2024-03-01', '2024-03-14']), 0);
  assert.equal(processCount(['2024-01-31', '2024-02-28']), 0);
  // 아직 시작하지 않은 기간은 세지 않고, 끝나는 날이 미래면 오늘까지만 센다
  assert.equal(processCount(['2027-01-01', null]), 0);
  assert.equal(processCount(['2026-12-01', '2027-12-31']), 1);
});

test('재직 중인 곳이 먼저 오고 총 경력과 기술별 기간을 센다', async () => {
  const { request, create } = await processUser();
  const pastId = await create('/careers', CAREER);
  await create('/careers', { ...CAREER, company: '한빛', startOn: '2023-01-01', endOn: '2023-06-30' });
  const nowId = await create('/careers', { ...CAREER, company: '지금 회사', startOn: processDay(0), endOn: null });
  await create(`/careers/${pastId}/works`, { ...WORK, skills: ['Java', 'java', ' Oracle '] });
  await create(`/careers/${pastId}/works`, { ...WORK, title: '정보계', startOn: '2021-10-01', endOn: '2022-06-30', skills: ['JAVA'] });
  const { months, careers, skills } = await processLoad(request);
  assert.equal(months, 29);
  assert.deepEqual(careers.map(({ company }) => company), ['지금 회사', '한빛', '새봄테크']);
  assert.equal(careers[0].id, nowId);
  assert.equal(careers[2].months, 27);
  assert.deepEqual(careers[2].works.map(({ title }) => title), ['정보계', '카드사 API']);
  assert.deepEqual(careers[2].works[1].skills, ['Java', 'Oracle']);
  assert.deepEqual(skills.map(({ name, months }) => [name.toLowerCase(), months]), [['java', 15], ['oracle', 10]]);
});

test('지난 일은 끝난 날에 완료한 프로젝트로, 하고 있는 일은 진행 중인 프로젝트로 목표에 생긴다', async () => {
  const { request, create } = await processUser();
  const careerId = await create('/careers', { ...CAREER, endOn: null });
  const pastId = await create(`/careers/${careerId}/works`, WORK);
  const nowId = await create(`/careers/${careerId}/works`, { ...WORK, title: '포털', startOn: processDay(-10), endOn: processDay(30) });
  const goals = (await (await request('GET', '/goals')).json()) as { id: string; status: string; career: object | null }[];
  assert.deepEqual(goals.map(({ id, status, career }) => [id, status, career]), [
    [pastId, 'DONE', { id: careerId, company: '새봄테크' }],
    [nowId, 'ACTIVE', { id: careerId, company: '새봄테크' }],
  ]);
  const year = (await (await request('GET', '/plans/year/2022-01-01')).json()) as { doneGoals: { id: string; doneOn: string }[] };
  assert.deepEqual(year.doneGoals.map(({ id, doneOn }) => [id, doneOn]), [[pastId, '2022-01-31']]);
  const [{ works }] = (await processLoad(request)).careers;
  assert.deepEqual(works.map(({ id, endOn }) => [id, endOn]), [[nowId, null], [pastId, '2022-01-31']]);

  // 끝난 날을 고치면 완료한 날과 목표일이 함께 바뀐다
  const path = `/careers/${careerId}/works/${pastId}`;
  assert.equal((await request('PUT', path, { ...WORK, endOn: '2022-03-31' })).status, 204);
  assert.equal((await request('PUT', path, { ...WORK, endOn: processDay(1) })).status, 400);
  const past = (await processLoad(request)).careers[0].works[1];
  assert.deepEqual([past.endOn, past.dueOn], ['2022-03-31', '2022-03-31']);
});

test('있는 프로젝트를 이어도 상태와 할 일은 그대로이고, 빼면 프로젝트와 한 일은 남는다', async () => {
  const { request, create } = await processUser();
  const careerId = await create('/careers', { ...CAREER, endOn: null });
  const otherId = await create('/careers', { ...CAREER, company: '한빛' });
  const goal = { title: '포털', startOn: processDay(-10), dueOn: processDay(30) };
  const goalId = await create('/goals', goal);
  await create('/tasks', { title: '설계', goalId });
  await request('PATCH', `/goals/${goalId}`, { status: 'PAUSED' });
  const path = `/careers/${careerId}/works/${goalId}`;
  assert.equal((await request('PUT', path, { title: '포털 개발', startOn: goal.startOn, endOn: goal.dueOn, duties: ' API ' })).status, 204);
  assert.equal((await request('PUT', `/careers/${otherId}/works/${goalId}`, { ...WORK })).status, 400);
  const linked = (await (await request('GET', `/goals/${goalId}`)).json()) as Record<string, unknown>;
  assert.deepEqual([linked.title, linked.status, linked.taskCount], ['포털 개발', 'PAUSED', 1]);

  // 일찍 완료해도 목표일은 남는다
  await request('PATCH', `/goals/${goalId}`, { status: 'DONE' });
  await request('PUT', path, { title: '포털 개발', startOn: goal.startOn, endOn: processDay(-1) });
  const work = (await processLoad(request)).careers[0].works[0];
  assert.deepEqual([work.endOn, work.dueOn], [processDay(-1), goal.dueOn]);

  // 맡은 프로젝트에 한 일을 남기면 멈춘 것으로 보지 않는다
  const quietId = await create(`/careers/${careerId}/works`, { ...WORK, title: '운영', startOn: processDay(-60), endOn: processDay(60) });
  const processPace = async () => ((await (await request('GET', `/goals/${quietId}`)).json()) as { pace: string | null }).pace;
  assert.equal(await processPace(), 'STOPPED');
  const quietLogId = await create('/careers/logs', { careerId, workId: quietId, title: '점검', date: processDay(0) });
  assert.notEqual(await processPace(), 'STOPPED');
  await request('DELETE', `/careers/logs/${quietLogId}`);
  await request('DELETE', `/careers/${careerId}/works/${quietId}`);

  const logId = await create('/careers/logs', { careerId, workId: goalId, title: '속도 개선', date: processDay(0) });
  assert.equal((await request('DELETE', path)).status, 204);
  assert.equal((await request('DELETE', path)).status, 404);
  const { works, logs } = (await processLoad(request)).careers[0];
  assert.deepEqual([works.length, logs[0].id, logs[0].workId], [0, logId, null]);
  const left = (await (await request('GET', `/goals/${goalId}`)).json()) as { career: null };
  assert.equal(left.career, null);

  // 경력을 삭제해도 맡았던 프로젝트는 목표에 남는다
  await request('PUT', path, { title: '포털 개발', startOn: goal.startOn, endOn: processDay(-1) });
  assert.equal((await request('DELETE', `/careers/${careerId}`)).status, 204);
  assert.equal((await request('GET', `/goals/${goalId}`)).status, 200);
});

test('한 일은 제목과 날짜만으로 남기고, 다른 경력의 프로젝트에는 이을 수 없다', async () => {
  const { request, create } = await processUser();
  const careerId = await create('/careers', { ...CAREER, endOn: null });
  const otherId = await create('/careers', { ...CAREER, company: '한빛' });
  const workId = await create(`/careers/${otherId}/works`, WORK);
  const log = { careerId, title: ' 속도 개선 ', date: processDay(-1) };
  const id = await create('/careers/logs', log);
  for (const wrong of [
    { workId },
    { date: processDay(1) },
    { title: ' ' },
    { careerId: undefined },
    { result: '가'.repeat(2001) },
    { isInResume: 'true' },
  ]) {
    assert.equal((await request('POST', '/careers/logs', { ...log, ...wrong })).status, 400, JSON.stringify(wrong));
  }
  const saved = { ...log, careerId: otherId, workId, result: '0.8초', isInResume: true };
  assert.equal((await request('PUT', `/careers/logs/${id}`, saved)).status, 204);
  const { careers } = await processLoad(request);
  assert.equal(careers[0].logs.length, 0);
  const { situation: _situation, solution: _solution, ...moved } = careers[1].logs[0] as Careers['careers'][0]['logs'][0] & Record<string, unknown>;
  assert.deepEqual(moved, { id, workId, title: '속도 개선', date: processDay(-1), result: '0.8초', isInResume: true });
  assert.equal((await request('DELETE', `/careers/logs/${id}`)).status, 204);
  assert.equal((await request('DELETE', `/careers/logs/${id}`)).status, 404);
});

test('형태가 틀린 경력과 맡은 프로젝트는 저장하지 않는다', async () => {
  const { request, create } = await processUser();
  for (const wrong of [
    { company: '' },
    { role: undefined },
    { employment: 'BOSS' },
    { startOn: processDay(1), endOn: null },
    { endOn: '2021-01-31' },
    { startOn: '2021-02-30' },
  ]) {
    assert.equal((await request('POST', '/careers', { ...CAREER, ...wrong })).status, 400, JSON.stringify(wrong));
  }
  // 하루만 일한 곳도 있을 수 있다
  const careerId = await create('/careers', { ...CAREER, endOn: CAREER.startOn });
  for (const wrong of [
    { title: '' },
    { endOn: WORK.startOn },
    { endOn: undefined },
    { skills: 'Java' },
    { skills: [''] },
    { skills: ['가'.repeat(51)] },
    { skills: Array.from({ length: 31 }, (_, index) => `기술${index}`) },
    { duties: '가'.repeat(3001) },
  ]) {
    assert.equal((await request('POST', `/careers/${careerId}/works`, { ...WORK, ...wrong })).status, 400, JSON.stringify(wrong));
  }
  assert.equal((await processLoad(request)).careers[0].works.length, 0);
});
