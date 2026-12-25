const DAY = 24 * 60 * 60 * 1000;

const seoulFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

// DB의 날짜 열은 UTC 0시인 Date로 오간다. 서울의 오늘도 같은 모양으로 만든다
export const processToday = (now = new Date()) => new Date(seoulFormat.format(now));

// 반복 규칙에 맞는, after보다 뒤의 첫 날짜
export const processNextDate = (repeatRule: string, after: Date) => {
  const [type, value] = repeatRule.split(':');
  if (type === 'DAILY') return new Date(after.getTime() + DAY);

  if (type === 'WEEKLY') {
    const weekdays = value.split(',').map((weekday) => Number(weekday) % 7);
    let next = new Date(after.getTime() + DAY);
    while (!weekdays.includes(next.getUTCDay())) next = new Date(next.getTime() + DAY);
    return next;
  }

  for (let month = after.getUTCMonth(); ; month++) {
    // 다음 달의 0일은 이번 달의 마지막 날이다
    const lastDay = new Date(Date.UTC(after.getUTCFullYear(), month + 1, 0)).getUTCDate();
    const next = new Date(Date.UTC(after.getUTCFullYear(), month, Math.min(Number(value), lastDay)));
    if (next > after) return next;
  }
};
