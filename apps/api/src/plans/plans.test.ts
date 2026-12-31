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
import { DAY, processToday, processWeekStart } from '../tasks/task-date.js';

type Week = {
  startOn: string;
  focuses: {
    id: string;
    type: string;
    title: string;
    taskCount: number;
    doneCount: number;
    habits: { title: string; target: number; count: number }[];
  }[];
  tasks: { title: string }[];
  doneTasks: { title: string }[];
  doneCount: number;
  focusDoneCount: number;
  others: { title: string; count: number }[];
  good: string | null;
  change: string | null;
  isReviewed: boolean;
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

const processRequest = (cookie: string, method: string, path: string, body?: object) =>
  fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const processId = async (cookie: string, path: string, body: object) => {
  const response = await processRequest(cookie, 'POST', path, body);
  assert.equal(response.status, 201);
  return ((await response.json()) as { id: string }).id;
};

// 어느 요일에 돌려도 결과가 같도록, 모든 날이 지난 지난주로 확인한다
const lastWeek = processWeekStart(processToday()).getTime() - 7 * DAY;
const processDay = (index: number) => new Date(lastWeek + index * DAY).toISOString().slice(0, 10);
const path = `/plans/week/${processDay(0)}`;

const processWeek = async (cookie: string) => (await processRequest(cookie, 'GET', path)).json() as Promise<Week>;

const processGoal = (cookie: string, title: string) =>
  processId(cookie, '/goals', { title, startOn: processDay(-30), dueOn: processDay(60) });

test('고른 순서대로 그 주의 할 일과 습관을 센다', async () => {
  const { cookie } = await processUser();
  assert.deepEqual(await processWeek(cookie), {
    startOn: processDay(0),
    focuses: [],
    tasks: [],
    doneTasks: [],
    doneCount: 0,
    focusDoneCount: 0,
    others: [],
    good: null,
    change: null,
    isReviewed: false,
  });

  const goalId = await processGoal(cookie, '벌크업');
  const processHabit = (body: object) =>
    processId(cookie, '/habits', { startOn: processDay(-7), frequency: 'WEEKLY', weeklyCount: 3, ...body });
  const gymId = await processHabit({ title: '헬스', goalId });
  const guitarId = await processHabit({ title: '기타' });
  // 그 주의 첫날과 마지막 날은 넣고, 바로 앞과 뒤의 날은 뺀다
  for (const index of [-1, 0, 6, 7]) await processId(cookie, '/tasks', { title: `${index}`, date: processDay(index), goalId });
  await processId(cookie, '/tasks', { title: '프로젝트 없음', date: processDay(2) });
  const first = (await processWeek(cookie)).tasks[0] as unknown as { id: string };
  assert.equal((await processRequest(cookie, 'PUT', `/tasks/${first.id}/done`)).status, 204);
  for (const index of [-1, 0, 6, 7]) {
    // 오지 않은 날은 기록할 수 없다
    const status = processDay(index) > processToday().toISOString().slice(0, 10) ? 400 : 204;
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${gymId}/logs/${processDay(index)}`)).status, status);
  }

  assert.equal((await processRequest(cookie, 'PUT', path, { focusIds: [guitarId, goalId] })).status, 204);
  const week = await processWeek(cookie);
  assert.deepEqual(
    week.tasks.map(({ title }) => title),
    ['0', '6', '프로젝트 없음'],
  );
  assert.deepEqual(week.focuses, [
    {
      id: guitarId,
      type: 'HABIT',
      title: '기타',
      taskCount: 0,
      doneCount: 0,
      habits: [{ id: guitarId, title: '기타', target: 3, count: 0 }],
      isOngoing: true,
    },
    {
      id: goalId,
      type: 'GOAL',
      title: '벌크업',
      taskCount: 2,
      doneCount: 1,
      habits: [{ id: gymId, title: '헬스', target: 3, count: 2 }],
      isOngoing: true,
    },
  ]);

  // 지운 목표는 건너뛰고, 다시 고르면 바뀐다
  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${goalId}`)).status, 204);
  assert.deepEqual(
    (await processWeek(cookie)).focuses.map(({ id }) => id),
    [guitarId],
  );
  assert.equal((await processRequest(cookie, 'PUT', path, { focusIds: [] })).status, 204);
  assert.deepEqual((await processWeek(cookie)).focuses, []);
});

test('상위 프로젝트를 고르면 하위의 할 일과 습관도 세고, 둘 다 골라도 한 일은 한 번만 센다', async () => {
  const { id: userId, cookie } = await processUser();
  const parentId = await processGoal(cookie, '학사');
  const childId = await processId(cookie, '/goals', {
    title: '3-2학기',
    startOn: processDay(-30),
    dueOn: processDay(60),
    parentId,
  });
  const otherId = await processGoal(cookie, '이직');
  await processId(cookie, '/habits', {
    title: '복습',
    startOn: processDay(-7),
    frequency: 'WEEKLY',
    weeklyCount: 3,
    goalId: childId,
  });
  for (const goalId of [parentId, childId, otherId]) {
    const id = await processId(cookie, '/tasks', { title: '할 일', date: processDay(1), goalId });
    assert.equal((await processRequest(cookie, 'PUT', `/tasks/${id}/done`)).status, 204);
  }
  await processId(cookie, '/tasks', { title: '남은 일', date: processDay(2), goalId: childId });
  await prisma.activityEvent.updateMany({ where: { userId }, data: { date: new Date(processDay(1)) } });
  const processFocus = async (focusIds: string[]) => {
    assert.equal((await processRequest(cookie, 'PUT', path, { focusIds })).status, 204);
    const { focuses, focusDoneCount, others } = await processWeek(cookie);
    return {
      focuses: focuses.map(({ doneCount, taskCount, habits }) => [doneCount, taskCount, habits.length]),
      focusDoneCount,
      others: others.map(({ title }) => title),
    };
  };

  assert.deepEqual(await processFocus([parentId]), { focuses: [[2, 3, 1]], focusDoneCount: 2, others: ['이직'] });
  // 하위만 고르면 상위의 것은 세지 않는다
  assert.deepEqual(await processFocus([childId]), {
    focuses: [[1, 2, 1]],
    focusDoneCount: 1,
    others: ['학사', '이직'],
  });
  assert.deepEqual(await processFocus([parentId, childId]), {
    focuses: [
      [2, 3, 1],
      [1, 2, 1],
    ],
    focusDoneCount: 2,
    others: ['이직'],
  });
});

test('목표는 3개까지, 내 것만 고르고 월요일이 아니면 거절한다', async () => {
  const { cookie } = await processUser();
  const other = await processUser();
  const ids = [];
  for (const title of ['가', '나', '다', '라']) ids.push(await processGoal(cookie, title));
  const processSave = async (focusIds: unknown, savePath = path) =>
    (await processRequest(cookie, 'PUT', savePath, { focusIds })).status;

  assert.equal(await processSave(ids.slice(0, 3)), 204);
  assert.equal(await processSave(ids), 400);
  assert.equal(await processSave([ids[0], ids[0]]), 400);
  assert.equal(await processSave([await processGoal(other.cookie, '남의 목표')]), 400);
  for (const wrong of [undefined, 'x', ['x'], [1]]) assert.equal(await processSave(wrong), 400);
  assert.equal(await processSave([], `/plans/week/${processDay(1)}`), 400);
  assert.equal(await processSave([], '/plans/week/2026-02-30'), 400);
  assert.equal((await processWeek(cookie)).focuses.length, 3);
  assert.deepEqual((await processWeek(other.cookie)).focuses, []);
  assert.equal((await processRequest('', 'GET', path)).status, 401);
});

test('한 일이 집중할 목표로 얼마나 이어졌는지 세고, 돌아보며 다음 주 목표를 정한다', async () => {
  const { id: userId, cookie } = await processUser();
  const goalId = await processGoal(cookie, '이직');
  const otherId = await processGoal(cookie, '이사');
  const processHabit = (body: object) =>
    processId(cookie, '/habits', { startOn: processDay(-7), frequency: 'WEEKLY', weeklyCount: 3, ...body });
  const guitarId = await processHabit({ title: '기타' });
  const waterId = await processHabit({ title: '물', dailyAmount: 8 });
  const gymId = await processHabit({ title: '헬스', goalId });
  for (const [title, taskGoalId] of [
    ['가', goalId],
    ['나', otherId],
    ['다', otherId],
    ['라', null],
  ]) {
    const id = await processId(cookie, '/tasks', { title, goalId: taskGoalId });
    assert.equal((await processRequest(cookie, 'PUT', `/tasks/${id}/done`)).status, 204);
  }
  // 할 일은 오늘 끝낸 것으로 남으므로 지난주로 옮긴다
  await prisma.activityEvent.updateMany({ where: { userId }, data: { date: new Date(processDay(3)) } });
  const processLog = async (id: string, index: number, amount?: number) =>
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${id}/logs/${processDay(index)}`, { amount })).status, 204);
  for (const index of [-1, 0, 1]) await processLog(guitarId, index);
  await processLog(gymId, 2);
  // 덜 채운 날은 세지 않는다
  await processLog(waterId, 2, 3);
  await processLog(waterId, 3, 8);

  assert.equal((await processRequest(cookie, 'PUT', path, { focusIds: [goalId, guitarId] })).status, 204);
  const week = await processWeek(cookie);
  // 가, 헬스 하루, 기타 이틀이 집중할 목표로 이어졌다
  assert.deepEqual([week.doneCount, week.focusDoneCount], [8, 4]);
  assert.deepEqual(week.others.map(({ title, count }) => `${title} ${count}`).sort(), [
    '물 1',
    '이사 2',
    '프로젝트 없는 할 일 1',
  ]);
  assert.equal(week.others[0].title, '이사');

  const processReview = async (body: object, reviewPath = path) =>
    (await processRequest(cookie, 'PUT', `${reviewPath}/review`, body)).status;
  const nextPath = `/plans/week/${processDay(7)}`;
  const processNext = async () =>
    ((await (await processRequest(cookie, 'GET', nextPath)).json()) as Week).focuses.map(({ id }) => id);

  // 다음 주 목표가 잘못되면 돌아보기도 저장하지 않는다
  assert.equal(await processReview({ good: '꾸준했다', nextFocusIds: [userId] }), 400);
  assert.equal(await processReview({ good: 'ㄱ'.repeat(201) }), 400);
  assert.equal((await processWeek(cookie)).isReviewed, false);

  assert.equal(await processReview({ good: ' 꾸준했다 ', change: '', nextFocusIds: [guitarId] }), 204);
  const reviewed = await processWeek(cookie);
  assert.deepEqual([reviewed.good, reviewed.change, reviewed.isReviewed], ['꾸준했다', null, true]);
  assert.equal(reviewed.focuses.length, 2);
  assert.deepEqual(await processNext(), [guitarId]);

  // 다음 주 목표를 보내지 않으면 그대로 둔다
  assert.equal(await processReview({ change: '일찍 자기' }), 204);
  assert.deepEqual(await processNext(), [guitarId]);

  // 지운 목표로 한 일도 한 일로 남는다
  assert.equal((await processRequest(cookie, 'DELETE', `/goals/${otherId}`)).status, 204);
  const deleted = await processWeek(cookie);
  assert.equal(deleted.doneCount, 8);
  assert.equal(deleted.others.find(({ title }) => title === '삭제한 목표')?.count, 2);

  // 아직 일요일이 오지 않은 주는 돌아볼 수 없다
  assert.equal(await processReview({}, `/plans/week/${processDay(14)}`), 400);
});

test('지난달의 주별 한 일과 진행률의 변화를 보고, 이달의 목표와 다짐을 정한다', async () => {
  const { id: userId, cookie } = await processUser();
  const today = processToday();
  const processMonthDate = (month: number, day: number) =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + month, day)).toISOString().slice(0, 10);
  const monthPath = `/plans/month/${processMonthDate(-1, 1)}`;
  const processMonth = async () =>
    (await (await processRequest(cookie, 'GET', monthPath)).json()) as {
      resolution: string | null;
      focuses: { id: string; type: string; count: number }[];
      progresses: { title: string; from: number | null; to: number | null }[];
      weeks: { startOn: string; endOn: string; count: number }[];
      dues: { title: string }[];
    };
  const processProject = (body: object) =>
    processId(cookie, '/goals', { startOn: processMonthDate(-3, 1), dueOn: processMonthDate(3, 1), ...body });

  const jobId = await processProject({ title: '이직' });
  const moneyId = await processProject({ title: '비상금', measure: 'NUMBER', startValue: 0, targetValue: 100 });
  await processProject({ title: '체중', measure: 'WEIGHT', startValue: 80, targetValue: 70 });
  await processProject({ title: '다음 달부터', startOn: processMonthDate(1, 1) });
  // 서울 0시를 기준으로 지지난달 끝, 지난달 처음과 끝, 이달 처음에 끝낸 할 일
  for (const doneAt of [
    `${processMonthDate(-1, 0)}T14:59:59Z`,
    `${processMonthDate(-1, 0)}T15:00:00Z`,
    `${processMonthDate(0, 0)}T14:59:59Z`,
    `${processMonthDate(0, 0)}T15:00:00Z`,
  ]) {
    const task = await prisma.task.create({ data: { userId, title: '할 일', goalId: jobId, doneAt: new Date(doneAt) } });
    const date = processToday(new Date(doneAt));
    await prisma.activityEvent.create({ data: { userId, type: 'TASK', refId: task.id, goalId: jobId, date } });
  }
  for (const [date, value] of [
    [processMonthDate(-1, 0), 10],
    [processMonthDate(-1, 5), 25],
    [processMonthDate(-1, 20), 40],
  ]) {
    assert.equal((await processRequest(cookie, 'PUT', `/goals/${moneyId}/logs/${date}`, { value })).status, 204);
  }
  assert.equal((await processRequest(cookie, 'PUT', `/body/${processMonthDate(-1, 10)}`, { weight: 77 })).status, 204);
  const guitarId = await processId(cookie, '/habits', {
    title: '기타',
    startOn: processMonthDate(-2, 1),
    frequency: 'WEEKLY',
    weeklyCount: 3,
  });
  for (const date of [processMonthDate(-1, 0), processMonthDate(-1, 1), processMonthDate(-1, 15)]) {
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${guitarId}/logs/${date}`)).status, 204);
  }

  const month = await processMonth();
  assert.deepEqual(
    month.progresses.map(({ title, from, to }) => [title, from, to]),
    [
      ['이직', 25, 75],
      ['비상금', 10, 40],
      ['체중', 0, 30],
    ],
  );
  // 끝낸 할 일 2개와 기타 2일. 숫자 기록은 세지 않는다
  assert.equal(
    month.weeks.reduce((sum, { count }) => sum + count, 0),
    4,
  );
  assert.equal(month.weeks[0].startOn, processMonthDate(-1, 1));
  assert.equal(month.weeks.at(-1)!.endOn, processMonthDate(0, 0));
  for (const { startOn } of month.weeks.slice(1)) assert.equal(new Date(startOn).getUTCDay(), 1);
  assert.equal(month.dues.length, 4);

  const processSave = async (body: object, path = monthPath) => (await processRequest(cookie, 'PUT', path, body)).status;
  assert.equal(await processSave({ focusIds: [guitarId, jobId], resolution: ' 매일 한 줄씩 ' }), 204);
  const saved = await processMonth();
  assert.equal(saved.resolution, '매일 한 줄씩');
  assert.deepEqual(
    saved.focuses.map(({ id, type, count }) => [id, type, count]),
    [
      [guitarId, 'HABIT', 2],
      [jobId, 'GOAL', 0],
    ],
  );
  assert.equal(await processSave({ focusIds: [], resolution: 'ㄱ'.repeat(201) }), 400);
  assert.equal(await processSave({ focusIds: [] }, `/plans/month/${processMonthDate(-1, 2)}`), 400);
});

test('한 해에 기록한 날과 끝낸 것을 보고, 올해의 목표와 다짐을 정한다', async () => {
  const { id: userId, cookie } = await processUser();
  const today = processToday().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const processYear = async (value: number) =>
    (await (await processRequest(cookie, 'GET', `/plans/year/${value}-01-01`)).json()) as {
      resolution: string | null;
      focuses: { id: string; dueOn: string | null; doneOn: string | null; count: number }[];
      recordedDays: string[];
      doneGoals: { id: string; doneOn: string }[];
      bookCount: number;
      taskCount: number;
      habitCount: number;
    };

  const goalId = await processId(cookie, '/goals', { title: '이사', startOn: `${year - 2}-01-01`, dueOn: `${year + 1}-01-01` });
  const guitarId = await processId(cookie, '/habits', {
    title: '기타',
    startOn: `${year - 2}-06-01`,
    frequency: 'WEEKLY',
    weeklyCount: 3,
  });
  // 지지난해 마지막 날, 지난해 첫날과 마지막 날
  for (const date of [`${year - 2}-12-31`, `${year - 1}-01-01`, `${year - 1}-12-31`]) {
    assert.equal((await processRequest(cookie, 'PUT', `/habits/${guitarId}/logs/${date}`)).status, 204);
  }
  const task = await prisma.task.create({ data: { userId, title: '짐 싸기', goalId, doneAt: new Date() } });
  await prisma.activityEvent.create({
    data: { userId, type: 'TASK', refId: task.id, goalId, date: new Date(`${year - 1}-01-01`) },
  });

  // 다 읽은 날이 그해인 책만 센다
  const book = { userId, title: '책', format: 'PAPER', progressUnit: 'PAGE' } as const;
  await prisma.book.createMany({
    data: [
      { ...book, status: 'FINISHED', finishedOn: new Date(`${year - 1}-12-31`) },
      { ...book, status: 'FINISHED', finishedOn: new Date(`${year}-01-01`) },
      { ...book, status: 'READING' },
    ],
  });

  const last = await processYear(year - 1);
  assert.equal(last.bookCount, 1);
  assert.deepEqual(last.recordedDays, [`${year - 1}-01-01`, `${year - 1}-12-31`]);
  assert.deepEqual([last.taskCount, last.habitCount, last.doneGoals.length], [1, 2, 0]);

  // 완료한 날은 오늘이고, 다른 값을 고쳐도 그대로이며, 다시 진행하면 비운다
  const processPatch = async (body: object) => (await processRequest(cookie, 'PATCH', `/goals/${goalId}`, body)).status;
  assert.equal(await processPatch({ status: 'DONE' }), 204);
  assert.deepEqual(
    (await processYear(year)).doneGoals.map(({ id, doneOn }) => [id, doneOn]),
    [[goalId, today]],
  );
  await prisma.goal.update({ where: { id: goalId }, data: { doneOn: new Date(`${year - 1}-05-05`) } });
  assert.equal(await processPatch({ title: '이사 마치기' }), 204);
  assert.equal((await processYear(year - 1)).doneGoals[0].doneOn, `${year - 1}-05-05`);
  assert.equal((await processYear(year)).doneGoals.length, 0);
  assert.equal(await processPatch({ status: 'ACTIVE' }), 204);
  assert.equal((await processYear(year - 1)).doneGoals.length, 0);

  const processSave = async (path: string, body: object) =>
    (await processRequest(cookie, 'PUT', `/plans/year/${path}`, body)).status;
  assert.equal(await processSave(`${year - 1}-01-01`, { focusIds: [goalId, guitarId], resolution: '끝까지 하기' }), 204);
  const saved = await processYear(year - 1);
  assert.equal(saved.resolution, '끝까지 하기');
  assert.deepEqual(
    saved.focuses.map(({ id, dueOn, count }) => [id, dueOn, count]),
    [
      [goalId, `${year + 1}-01-01`, 0],
      [guitarId, null, 2],
    ],
  );
  assert.equal(await processSave(`${year}-02-01`, { focusIds: [] }), 400);

  const { cookie: otherCookie } = await processUser();
  assert.equal((await processRequest(otherCookie, 'PUT', `/plans/year/${year}-01-01`, { focusIds: [goalId] })).status, 400);
});

test('연간 독서 목표는 다짐과 따로 저장되고, 내 계정의 그해에만 남는다', async () => {
  const { cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const processYear = async (value: string, year = 2026) =>
    (await (await processRequest(value, 'GET', `/plans/year/${year}-01-01`)).json()) as {
      bookTarget: number | null;
      resolution: string | null;
    };
  const processSave = async (bookTarget: unknown, startOn = '2026-01-01') =>
    (await processRequest(cookie, 'PUT', `/plans/year/${startOn}/book-target`, { bookTarget })).status;

  assert.equal((await processYear(cookie)).bookTarget, null);
  assert.equal(await processSave(20), 204);
  // 연간 플랜을 고쳐도 목표가 남고, 목표를 고쳐도 다짐이 남는다
  await processRequest(cookie, 'PUT', '/plans/year/2026-01-01', { focusIds: [], resolution: '끝까지 읽기' });
  assert.equal((await processYear(cookie)).bookTarget, 20);
  assert.equal(await processSave(24), 204);
  const saved = await processYear(cookie);
  assert.deepEqual([saved.bookTarget, saved.resolution], [24, '끝까지 읽기']);
  assert.equal((await processYear(cookie, 2027)).bookTarget, null);
  assert.equal((await processYear(otherCookie)).bookTarget, null);

  for (const value of [0, -1, 1001, 2.5, '20', null, undefined]) assert.equal(await processSave(value), 400, `${value}`);
  assert.equal(await processSave(20, '2026-02-01'), 400);
  assert.equal((await processRequest('', 'PUT', '/plans/year/2026-01-01/book-target', { bookTarget: 20 })).status, 401);
  assert.equal((await processYear(cookie)).bookTarget, 24);
});

test('캘린더에는 앞뒤 달을 포함한 6주의 할 일과 진행 중인 프로젝트만 나온다', async () => {
  const { cookie } = await processUser();
  // 2026년 12월의 표는 11월 30일 월요일부터 1월 10일까지다
  for (const date of ['2026-11-29', '2026-11-30', '2026-12-15', '2027-01-10', '2027-01-11']) {
    await processId(cookie, '/tasks', { title: date, date });
  }
  await processId(cookie, '/tasks', { title: '보관함' });
  const goalId = await processId(cookie, '/goals', { title: '이직', startOn: '2026-10-01', dueOn: '2027-01-31' });
  await processId(cookie, `/goals/${goalId}/milestones`, { title: '이력서', dueOn: '2026-12-10' });
  await processId(cookie, '/goals', { title: '끝난 기간', startOn: '2026-10-01', dueOn: '2026-11-29' });
  await processId(cookie, '/goals', { title: '완료', startOn: '2026-10-01', dueOn: '2027-01-31', status: 'DONE' });

  const processCalendar = async (value: string) =>
    (await (await processRequest(value, 'GET', '/plans/calendar/2026-12-01')).json()) as {
      tasks: { title: string }[];
      goals: { title: string; startOn: string; dueOn: string; milestones: { title: string; dueOn: string }[] }[];
    };
  const calendar = await processCalendar(cookie);
  assert.deepEqual(calendar.tasks.map(({ title }) => title).sort(), ['2026-11-30', '2026-12-15', '2027-01-10']);
  assert.deepEqual(
    calendar.goals.map(({ title, startOn, dueOn, milestones }) => [
      title,
      startOn,
      dueOn,
      milestones.map((item) => [item.title, item.dueOn]),
    ]),
    [['이직', '2026-10-01', '2027-01-31', [['이력서', '2026-12-10']]]],
  );
  assert.equal((await processRequest(cookie, 'GET', '/plans/calendar/2026-12-02')).status, 400);

  const { cookie: otherCookie } = await processUser();
  const other = await processCalendar(otherCookie);
  assert.deepEqual([other.tasks, other.goals], [[], []]);
});

test('캘린더에는 그날 남긴 독서, 공부, 습관, 회사에서 한 일이 나온다', async () => {
  const { id: userId, cookie } = await processUser();
  const { cookie: otherCookie } = await processUser();
  const date = new Date('2026-12-15');
  const createdAt = (minute: number) => new Date(Date.UTC(2026, 11, 15, 0, minute));
  await prisma.book.create({
    data: {
      ...{ userId, title: '사피엔스', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
      logs: {
        create: [
          { userId, date, startValue: 0, endValue: 20 },
          { userId, date, startValue: 20, endValue: 32 },
          { userId, date: new Date('2026-11-29'), startValue: 40, endValue: 50 },
        ],
      },
    },
  });
  await prisma.study.create({
    data: {
      ...{ userId, title: 'Kotlin', type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터' },
      logs: {
        create: [
          { userId, date, startValue: 3, endValue: 5, createdAt: createdAt(0) },
          { userId, date, startValue: 6, endValue: 6, createdAt: createdAt(1) },
          { userId, date, memo: '1챕터 40쪽', createdAt: createdAt(2) },
        ],
      },
    },
  });
  await prisma.habit.create({
    data: { userId, title: '물 마시기', unit: '잔', startOn: date, logs: { create: { date, amount: 3 } } },
  });
  await prisma.career.create({
    data: {
      ...{ userId, company: '새봄테크', employment: 'FULL_TIME', role: '개발', startOn: date },
      logs: { create: { title: '조회 속도 개선', date } },
    },
  });

  const processRecords = async (value: string) => {
    const response = await processRequest(value, 'GET', '/plans/calendar/2026-12-01');
    return ((await response.json()) as { records: { type: string; date: string; title: string; detail: string | null }[] }).records;
  };
  const records = await processRecords(cookie);
  assert.deepEqual(
    records.map(({ type, title, detail }) => [type, title, detail]),
    [
      ['READING', '사피엔스', '32쪽까지'],
      ['STUDY', 'Kotlin', '3~5챕터'],
      ['STUDY', 'Kotlin', '6챕터'],
      ['STUDY', 'Kotlin', null],
      ['HABIT', '물 마시기', '3잔'],
      ['CAREER', '조회 속도 개선', '새봄테크'],
    ],
  );
  assert.ok(records.every((record) => record.date === '2026-12-15'));
  assert.deepEqual(await processRecords(otherCookie), []);
});

test('날짜와 상관없이 그 주에 끝낸 할 일을 끝낸 순서로 준다', async () => {
  const { id: userId, cookie } = await processUser();
  const { id: otherId } = await processUser();
  // 서울의 월요일 0시는 UTC로 일요일 15시다
  const start = lastWeek - 9 * 60 * 60 * 1000;
  await prisma.task.createMany({
    data: [
      { userId, title: '일요일 밤', doneAt: new Date(start + 7 * DAY - 1) },
      { userId, title: '월요일 0시', doneAt: new Date(start), date: new Date(lastWeek - 3 * DAY) },
      { userId, title: '앞의 주', doneAt: new Date(start - 1) },
      { userId, title: '다음 주', doneAt: new Date(start + 7 * DAY) },
      { userId, title: '끝내지 않음', date: new Date(lastWeek) },
      { userId: otherId, title: '다른 사람', doneAt: new Date(start) },
    ],
  });
  assert.deepEqual(
    (await processWeek(cookie)).doneTasks.map(({ title }) => title),
    ['월요일 0시', '일요일 밤'],
  );
});
