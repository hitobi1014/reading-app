import { processRequest } from '@/offline';

export type PushSettings = {
  /** 서버에 알림 열쇠가 없으면 null */
  publicKey: string | null;
  remindAt: string | null;
  /** 알림을 켠 내 기기들의 주소 */
  endpoints: string[];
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
