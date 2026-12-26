import { processRequest } from '@/offline';

export type PushSettings = {
  /** 서버에 알림 열쇠가 없으면 null */
  publicKey: string | null;
  remindAt: string | null;
  /** 알림을 켠 내 기기들의 주소 */
  endpoints: string[];
};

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

/** 이 브라우저가 알림을 받을 수 있으면 서비스 워커를, 없으면 undefined를 준다 */
export const processPushWorker = async () =>
  'PushManager' in window && 'Notification' in window ? navigator.serviceWorker.getRegistration() : undefined;

/** 이 기기의 알림을 끈다. 켜져 있지 않으면 아무 일도 하지 않는다 */
export const processPushOff = async () => {
  const subscription = await (await processPushWorker())?.pushManager.getSubscription();
  if (!subscription) return;
  // 서버에서 지우지 못해도, 기기에서 끄면 서버가 다음에 보낼 때 알고 지운다
  await processRequest('DELETE', '/api/push', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};
