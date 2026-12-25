export type Task = {
  id: string;
  title: string;
  date: string | null;
  repeatRule: string | null;
  doneAt: string | null;
};

export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

const seoulFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
// 날짜만 있는 글자는 UTC 0시로 읽히므로 보여 줄 때도 UTC로 맞춘다
const dayFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' });

export const processToday = () => seoulFormat.format(new Date());

export const processTomorrow = () => seoulFormat.format(new Date(Date.now() + 24 * 60 * 60 * 1000));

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
