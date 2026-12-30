import type { GoalRef } from '@/goals/goal';
import { processPending, processRequest, processSend } from '@/offline';
import { processMatch } from '@/search/initials';

/** 할 일을 나눈 작은 일 */
export type ChecklistItem = { title: string; isDone: boolean };

export type Task = {
  id: string;
  title: string;
  description: string | null;
  /** 전에 기기에 저장해 둔 할 일에는 없을 수 있다 */
  checklist?: ChecklistItem[];
  priority: number | null;
  tags: string[];
  /** 연결한 프로젝트 */
  goal: GoalRef | null;
  /** 할 일을 묶은 중간 목표. 프로젝트 안에 있다 */
  milestone: { id: string; title: string } | null;
  date: string | null;
  /** 그날 할 시각(15:00). 이때 알린다. 전에 저장해 둔 할 일에는 없을 수 있다 */
  time?: string | null;
  /** 할 날이 된 뒤에 날짜를 미룬 횟수 */
  postponeCount?: number;
  repeatRule: string | null;
  doneAt: string | null;
};

/** 이만큼 미루면 목록에 횟수를 보여 주고 다른 방법을 권한다 */
export const MANY_POSTPONES = 3;

export const PRIORITIES = [
  { value: 1, label: 'P1', text: '중요하고 급함', color: 'text-p1' },
  { value: 2, label: 'P2', text: '중요함', color: 'text-p2' },
  { value: 3, label: 'P3', text: '급함', color: 'text-p3' },
  { value: 4, label: 'P4', text: '둘 다 아님', color: 'text-p4' },
];

export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

const seoulFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
// 날짜만 있는 글자는 UTC 0시로 읽히므로 보여 줄 때도 UTC로 맞춘다
const dayFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' });

export const processToday = () => seoulFormat.format(new Date());

/** 할 일을 끝낸 날 */
export const processDoneDay = (doneAt: string) => seoulFormat.format(new Date(doneAt));

/** 오늘 끝낸 할 일인지 */
export const processIsDoneToday = ({ doneAt }: Task) => !!doneAt && processDoneDay(doneAt) === processToday();

export const processAddDays = (date: string, days: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

// 달력은 기기 시간대의 Date를 쓴다. 날짜가 하루 밀리지 않게 연, 월, 일로 바꿔 주고받는다
export const processCalendarDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const processDateValue = (date: Date) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

/** 직접 쓴 날짜를 읽는다. 20261231, 261231, 2026-12-31, 27.1.9를 알아듣고, 없는 날짜면 null */
export const processTypedDate = (text: string) => {
  const parts =
    text.trim().match(/^(\d{4}|\d{2})(\d{2})(\d{2})$/) ?? text.trim().match(/^(\d{4}|\d{2})\D+(\d{1,2})\D+(\d{1,2})\D*$/);
  if (!parts) return null;
  const [, year, month, day] = parts;
  const value = `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const date = new Date(value);
  // 2월 30일은 3월 2일로 바뀌므로 다시 글자로 바꿔 비교한다
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
};

export const processWeekday = (date: string) => new Date(date).getUTCDay() || 7;

// 이름의 일부만 써도 찾고, 없는 이름이면 새로 만들 수 있게 한다
export const processTagOptions = (allTags: string[], selected: string[], query: string) => ({
  matches: allTags.filter((name) => !selected.includes(name) && processMatch(name, query)),
  newName: query && !allTags.includes(query) && !selected.includes(query) ? query : null,
});

/** 목록에는 마크다운 기호를 뺀 첫 줄만 보여 준다 */
export const processFirstLine = (description: string) =>
  description
    .split('\n')[0]
    .replace(/^\s*(#{1,6}|[-*+]|\d+\.|>)\s+/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?<!\\)(\*{1,3}|~~|`)(\S|\S.*?\S)\1/g, '$2')
    .replace(/\\([^\w\s])/g, '$1')
    // 편집기가 저장할 때 바꿔 둔 글자를 되돌린다
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

export const processDateText = (date: string) => dayFormat.format(new Date(date));

/** 23:54를 오후 11:54로 쓴다 */
export const processTimeText = (time: string) => {
  const hour = Number(time.slice(0, 2));
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}${time.slice(2)}`;
};

/** 지나간 날을 부르는 말. 일주일 전까지는 어제, 이번 주 화요일, 지난주 금요일이고 그 전은 날짜다. 한 주는 월요일에 시작한다 */
export const processPastDayText = (date: string) => {
  const today = processToday();
  const days = (Date.parse(date) - Date.parse(today)) / -86_400_000;
  if (days <= 0) return '오늘';
  if (days === 1) return '어제';
  if (days <= 7) return `${days < processWeekday(today) ? '이번 주' : '지난주'} ${WEEKDAYS[processWeekday(date) - 1]}요일`;
  const year = date.slice(0, 4);
  return `${year === today.slice(0, 4) ? '' : `${year}년 `}${processDateText(date)}`;
};

/** 규칙은 DAILY, WEEKLY:1,3, MONTHLY:26, YEARLY:12-26이고, 2주마다처럼 건너뛰면 WEEKLY/2:1,3으로 쓴다 */
export const processRepeatRule = (repeatRule: string) => {
  const [head, value = ''] = repeatRule.split(':');
  const [type, interval = '1'] = head.split('/');
  return { type, interval: Number(interval), value };
};

export const REPEAT_UNITS: Record<string, string> = { DAILY: '일', WEEKLY: '주', MONTHLY: '개월', YEARLY: '년' };
const REPEAT_EVERY: Record<string, string> = { DAILY: '매일', WEEKLY: '매주', MONTHLY: '매월', YEARLY: '매년' };

export const processRepeatText = (repeatRule: string) => {
  const { type, interval, value } = processRepeatRule(repeatRule);
  const every = interval === 1 ? REPEAT_EVERY[type] : `${interval}${REPEAT_UNITS[type]}마다`;
  if (type === 'DAILY') return every;
  if (value === '1,2,3,4,5') return `${every} 평일`;
  if (type === 'WEEKLY')
    return `${every} ${value
      .split(',')
      .map((weekday) => WEEKDAYS[Number(weekday) - 1])
      .join(', ')}`;
  return `${every} ${value.replace('-', '월 ')}일`;
};

/** 시작하는 날짜에 맞춘, 바로 고를 수 있는 반복 */
export const processRepeatPresets = (date: string) => {
  const weekday = processWeekday(date);
  const [, month, day] = date.split('-').map(Number);
  return [
    { rule: 'DAILY', label: '매일' },
    { rule: `WEEKLY:${weekday}`, label: `매주 (${WEEKDAYS[weekday - 1]})` },
    { rule: `MONTHLY:${day}`, label: `매월 (${day}일)` },
    { rule: `YEARLY:${month}-${day}`, label: `매년 (${month}월 ${day}일)` },
    { rule: 'WEEKLY:1,2,3,4,5', label: '매주 평일 (월~금요일)' },
  ];
};

/** date부터 세어 반복 규칙에 맞는 첫 날짜 */
export const processRepeatStart = (repeatRule: string, date: string) => {
  const { type, value } = processRepeatRule(repeatRule);
  if (type === 'DAILY') return date;
  const [day, month] = value.split('-').map(Number).reverse();
  let start = date;
  for (;;) {
    const next = processAddDays(start, 1);
    const [, startMonth, startDay] = start.split('-').map(Number);
    const isLastDay = next.endsWith('-01');
    if (type === 'WEEKLY' && value.split(',').includes(String(processWeekday(start)))) return start;
    // 31일처럼 그 달에 없는 날이면 마지막 날로 한다
    const isDay = startDay === day || (isLastDay && startDay < day);
    if (type !== 'WEEKLY' && isDay && (!month || month === startMonth)) return start;
    start = next;
  }
};

export const processSavedText = ({ date }: Task) => {
  if (!date) return '보관함에 저장했어요.';
  return date === processToday() ? '오늘 할 일로 저장했어요.' : `${processDateText(date)} 할 일로 저장했어요.`;
};

export const processTaskRequest = (method: string, path = '', body?: object) => processRequest(method, `/api/tasks${path}`, body);

/** 할 일을 끝내거나 되돌린다. 인터넷이 없으면 기기에 저장한다 */
export const processSendDone = (task: Task, doneAt: string | null) =>
  processSend(doneAt ? 'PUT' : 'DELETE', `/api/tasks/${task.id}/done`, {
    body: doneAt ? { doneAt } : undefined,
    label: `할 일 ‘${task.title}’ ${doneAt ? '체크' : '체크 취소'}`,
  });

/** 아직 서버에 보내지 못한 추가와 체크를 목록에 더한다. 추가한 할 일은 isShown인 것만 넣는다 */
export const processPendingTasks = (tasks: Task[], isShown: (task: Task) => boolean) =>
  processPending().reduce((list, { id, method, url, body, preview, error }) => {
    if (error) return list;
    if (method === 'POST' && url === '/api/tasks') {
      const task = { ...body, ...preview, id, doneAt: null } as Task;
      return isShown(task) && !list.some((item) => item.id === id) ? [...list, task] : list;
    }
    return list.map((task) =>
      url === `/api/tasks/${task.id}/done` ? { ...task, doneAt: method === 'PUT' ? (body!.doneAt as string) : null } : task,
    );
  }, tasks);
