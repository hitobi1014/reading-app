/** 831이나 1632, 8:31 PM처럼 쓴 글자를 08:31 모양으로 바꾼다. 시각이 아니면 null */
export const processTypedTime = (text: string) => {
  const digits = text.replace(/\D/g, '');
  if (!digits || digits.length > 4) return null;
  // 두 자리까지는 시만 쓴 것으로 본다
  const typedHour = Number(digits.length > 2 ? digits.slice(0, -2) : digits);
  const minute = digits.length > 2 ? digits.slice(-2) : '00';
  let hour = typedHour;
  if (/p|오후/i.test(text) && typedHour < 12) hour += 12;
  if (/a|오전/i.test(text) && typedHour === 12) hour = 0;
  return hour < 24 && Number(minute) < 60 ? `${String(hour).padStart(2, '0')}:${minute}` : null;
};

/** 16:32를 04:32 PM으로 쓴다 */
export const processClockText = (time: string) => {
  const hour = Number(time.slice(0, 2));
  return `${String(hour % 12 || 12).padStart(2, '0')}${time.slice(2)} ${hour < 12 ? 'AM' : 'PM'}`;
};
