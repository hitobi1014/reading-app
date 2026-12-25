export type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: number | null;
  tags: string[];
  date: string | null;
  repeatRule: string | null;
  doneAt: string | null;
};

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

export const processAddDays = (date: string, days: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

export const processWeekday = (date: string) => new Date(date).getUTCDay() || 7;

// 이름의 일부만 써도 찾고, 없는 이름이면 새로 만들 수 있게 한다
export const processTagOptions = (allTags: string[], selected: string[], query: string) => ({
  matches: allTags.filter((name) => !selected.includes(name) && name.toLowerCase().includes(query.toLowerCase())),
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

export const processRepeatText = (repeatRule: string) => {
  const [type, value] = repeatRule.split(':');
  if (type === 'DAILY') return '매일 반복';
  if (type === 'MONTHLY') return `매월 ${value}일 반복`;
  return `매주 ${value.split(',').map((weekday) => WEEKDAYS[Number(weekday) - 1]).join(', ')} 반복`;
};

export const processSavedText = ({ date }: Task) => {
  if (!date) return '보관함에 저장했어요.';
  return date === processToday() ? '오늘 할 일로 저장했어요.' : `${processDateText(date)} 할 일로 저장했어요.`;
};

export const processTaskRequest = (method: string, path = '', body?: object) =>
  fetch(`/api/tasks${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
