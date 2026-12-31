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
  const request = (query: string, path = '') =>
    fetch(`${baseUrl}/api/search${path}?q=${encodeURIComponent(query)}`, { headers: { cookie } });
  return { id: user.id, request };
};

type Result = Record<'tasks' | 'goals' | 'habits' | 'studies' | 'books' | 'notes', { id: string; title?: string }[]>;

const processTitles = async (response: Response) => {
  const result = (await response.json()) as Result;
  return Object.fromEntries(Object.entries(result).map(([name, items]) => [name, items.map(({ title }) => title)]));
};

test('할 일, 목표, 습관, 공부, 책, 메모에서 띄어 쓴 말이 모두 든 것을 찾는다', async () => {
  const { id: userId, request } = await processUser();
  const other = await processUser();
  const day = new Date('2026-03-01');
  const tag = { create: { userId, name: '제주여행' } };
  await prisma.task.create({ data: { userId, title: '끝낸 여행 준비', doneAt: new Date() } });
  await prisma.task.create({ data: { userId, title: '숙소 예약', description: '여행 전날까지' } });
  await prisma.task.create({ data: { userId, title: '렌터카', tags: tag } });
  await prisma.task.create({ data: { userId: other.id, title: '남의 여행' } });
  await prisma.goal.create({ data: { userId, title: '봄', memo: '여행 가기', startOn: day, dueOn: day } });
  await prisma.habit.create({ data: { userId, title: '여행 영어', startOn: day } });
  const book = await prisma.book.create({
    data: { userId, title: '여행의 이유', author: '김영하', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
  });
  const study = { userId, type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터' } as const;
  await prisma.study.create({ data: { ...study, title: '여행 일본어', author: '김선생' } });
  await prisma.study.create({
    data: { ...study, title: 'OPIC', logs: { create: { userId, date: day, memo: '여행 롤플레이 표현' } } },
  });
  await prisma.note.create({ data: { userId, bookId: book.id, type: 'QUOTE', content: '여행은 돌아오는 것', date: day } });

  assert.deepEqual(await processTitles(await request('여행')), {
    tasks: ['렌터카', '숙소 예약', '끝낸 여행 준비'],
    goals: ['봄'],
    habits: ['여행 영어'],
    studies: ['OPIC', '여행 일본어'],
    careers: [],
    books: ['여행의 이유'],
    notes: [undefined],
  });
  // 제목과 설명에 나뉘어 있어도 찾는다
  assert.deepEqual((await processTitles(await request(' 여행  숙소 '))).tasks, ['숙소 예약']);
  assert.deepEqual((await processTitles(await request('#제주'))).tasks, ['렌터카']);
  assert.deepEqual((await processTitles(await request('김영하 이유'))).books, ['여행의 이유']);
  assert.deepEqual((await processTitles(await request('김선생'))).studies, ['여행 일본어']);
  const found = (await (await request('opic 롤플레이')).json()) as { studies: { title: string; memo: string }[] };
  assert.deepEqual(
    found.studies.map(({ title, memo }) => [title, memo]),
    [['OPIC', '여행 롤플레이 표현']],
  );
  assert.deepEqual((await processTitles(await other.request('여행'))).studies, []);
  assert.deepEqual((await processTitles(await other.request('여행'))).tasks, ['남의 여행']);
});

test('기호도 쓴 그대로 찾고, 빈 말은 아무것도 찾지 않는다', async () => {
  const { id: userId, request } = await processUser();
  await prisma.task.createMany({
    data: ['할인 50% 확인', 'a_b 파일', String.raw`C:\\작업`, '그냥'].map((title) => ({ userId, title })),
  });
  assert.deepEqual((await processTitles(await request('%'))).tasks, ['할인 50% 확인']);
  assert.deepEqual((await processTitles(await request('_'))).tasks, ['a_b 파일']);
  assert.equal((await processTitles(await request('\\\\'))).tasks.length, 1);
  assert.deepEqual((await processTitles(await request('A_B'))).tasks, ['a_b 파일']);
  assert.deepEqual((await processTitles(await request('  '))).tasks, []);
  assert.equal((await request('가'.repeat(101))).status, 400);
});

test('초성만 쓰거나 글자와 섞어 써도 모든 종류에서 찾는다', async () => {
  const { id: userId, request } = await processUser();
  const other = await processUser();
  const day = new Date('2026-03-01');
  await prisma.task.create({ data: { userId, title: '여행 준비' } });
  await prisma.task.create({ data: { userId, title: '숙소', description: '여행 전날까지' } });
  await prisma.task.create({ data: { userId, title: '렌터카', tags: { create: { userId, name: '여행' } } } });
  await prisma.task.create({ data: { userId, title: '까치 (밥) 값' } });
  await prisma.task.create({ data: { userId: other.id, title: '남의 여행' } });
  await prisma.goal.create({ data: { userId, title: '봄', memo: '여행 가기', startOn: day, dueOn: day } });
  await prisma.habit.create({ data: { userId, title: '여행 영어', startOn: day } });
  const book = await prisma.book.create({
    data: { userId, title: '여행의 이유', author: '김영하', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
  });
  await prisma.study.create({
    data: {
      userId, type: 'TEXTBOOK', status: 'ACTIVE', unit: '챕터', title: 'OPIC',
      logs: { create: { userId, date: day, memo: '여행 롤플레이' } },
    },
  });
  await prisma.note.create({ data: { userId, bookId: book.id, type: 'QUOTE', content: '여행은 돌아오는 것', date: day } });

  assert.deepEqual(await processTitles(await request('ㅇㅎ')), {
    tasks: ['렌터카', '숙소', '여행 준비'],
    goals: ['봄'],
    habits: ['여행 영어'],
    studies: ['OPIC'],
    careers: [],
    books: ['여행의 이유'],
    notes: [undefined],
  });
  const found = (await (await request('opic ㄹㅍㄹㅇ')).json()) as { studies: { memo: string }[] };
  assert.deepEqual(found.studies.map(({ memo }) => memo), ['여행 롤플레이']);
  // 띄어쓰기를 빼거나, 글자와 섞거나, 저자와 나눠 써도 찾는다
  for (const query of ['ㅇㅎㅇㅇㅇ', '여ㅎ의', 'ㄱㅇㅎ 이유']) {
    assert.deepEqual((await processTitles(await request(query))).books, ['여행의 이유'], query);
  }
  assert.deepEqual((await processTitles(await request('#ㅇㅎ'))).tasks, ['렌터카']);
  // 자판은 ㅂㅅ을 이어 치면 ㅄ으로 합친다. 된소리와 기호는 쓴 그대로 찾는다
  await prisma.task.create({ data: { userId, title: '버스 예매' } });
  assert.deepEqual((await processTitles(await request('ㅄ'))).tasks, ['버스 예매']);
  assert.deepEqual((await processTitles(await request('ㄲㅊ(ㅂ)'))).tasks, ['까치 (밥) 값']);
  assert.deepEqual((await processTitles(await request('ㄱㅊ'))).tasks, []);
  assert.deepEqual((await processTitles(await other.request('ㅇㅎ'))).tasks, ['남의 여행']);
});

test('회사, 맡은 프로젝트, 기술, 한 일을 경력에서 찾고 남의 것은 나오지 않는다', async () => {
  const { id: userId, request } = await processUser();
  const other = await processUser();
  const day = new Date('2026-03-01');
  const career = await prisma.career.create({
    data: { userId, company: '새봄테크', employment: 'FULL_TIME', role: '백엔드 개발', startOn: day },
  });
  await prisma.goal.create({
    data: {
      userId, title: '상담 포털', startOn: day, dueOn: new Date('2026-12-31'),
      careerWork: { create: { careerId: career.id, duties: '조회 API', skills: ['Spring Boot', 'Java'] } },
    },
  });
  await prisma.careerLog.create({ data: { careerId: career.id, title: '속도 개선', result: '4.2초에서 0.8초', date: day } });

  for (const [query, titles] of [
    ['새봄', ['새봄테크']],
    ['ㅂㅇㄷ', ['새봄테크']],
    ['spring', ['상담 포털']],
    ['java 조회', ['상담 포털']],
    ['0.8초', ['속도 개선']],
    ['ㅅㄷ ㄱㅅ', ['속도 개선']],
  ] as const) {
    assert.deepEqual((await processTitles(await request(query))).careers, titles, query);
    assert.deepEqual((await processTitles(await other.request(query))).careers, [], query);
  }
});

test('날짜가 있는 것을 오늘부터 가까운 순서로 다가오는 것과 지난 것으로 나눠 찾는다', async () => {
  const { id: userId, request } = await processUser();
  const other = await processUser();
  const processDay = (days: number) => new Date(processToday().getTime() + days * DAY);
  await prisma.task.createMany({
    data: [
      { userId, title: '병원 결과 듣기', date: processDay(40) },
      { userId, title: '병원 진료', date: processDay(0) },
      { userId, title: '병원 예약', date: processDay(-3), doneAt: new Date() },
      { userId, title: '날짜 없는 병원' },
      { userId: other.id, title: '남의 병원', date: processDay(1) },
    ],
  });
  await prisma.task.create({
    data: { userId, title: '검진', date: processDay(5), tags: { create: { userId, name: '병원' } } },
  });
  await prisma.goal.create({
    data: {
      ...{ userId, title: '건강', startOn: processDay(-9), dueOn: processDay(90) },
      milestones: { create: { title: '병원 고르기', dueOn: processDay(-1) } },
    },
  });
  const book = await prisma.book.create({
    data: {
      ...{ userId, title: '병원의 역사', format: 'PAPER', progressUnit: 'PAGE', status: 'READING' },
      logs: {
        create: [
          { userId, date: processDay(-8), startValue: 0, endValue: 10 },
          { userId, date: processDay(-6), startValue: 10, endValue: 20 },
        ],
      },
    },
  });
  await prisma.note.create({ data: { userId, bookId: book.id, type: 'QUOTE', content: '병원이라는 곳', date: processDay(-7) } });
  await prisma.career.create({
    data: {
      ...{ userId, company: '새봄테크', employment: 'FULL_TIME', role: '개발', startOn: processDay(-99) },
      logs: { create: { title: '병원 대기 줄이기', date: processDay(-50) } },
    },
  });

  type Item = { type: string; title: string; date: string };
  const processDates = async (send: typeof request, query: string) => {
    const response = await send(query, '/dates');
    assert.equal(response.status, 200);
    const { upcoming, past } = (await response.json()) as Record<'upcoming' | 'past', Item[]>;
    return [upcoming, past].map((items) => items.map(({ type, title }) => `${type} ${title}`));
  };
  const all = [
    ['TASK 병원 진료', 'TASK 검진', 'TASK 병원 결과 듣기'],
    [
      ...['MILESTONE 병원 고르기', 'DONE_TASK 병원 예약', 'READING 병원의 역사'],
      ...['NOTE 병원이라는 곳', 'CAREER 병원 대기 줄이기'],
    ],
  ];
  assert.deepEqual(await processDates(request, '병원'), all);
  assert.deepEqual(await processDates(request, 'ㅂㅇ'), all);
  assert.deepEqual(await processDates(request, '#병원'), [['TASK 검진'], []]);
  assert.deepEqual(await processDates(request, '결과 병원'), [['TASK 병원 결과 듣기'], []]);
  assert.deepEqual(await processDates(request, ' '), [[], []]);
  assert.deepEqual(await processDates(other.request, '병원'), [['TASK 남의 병원'], []]);
  assert.equal((await request('가'.repeat(101), '/dates')).status, 400);
});
