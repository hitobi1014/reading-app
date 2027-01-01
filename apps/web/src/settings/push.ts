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

/** 이 기기에서 알림을 켠 사람의 id. 끄거나 로그아웃하면 지운다 */
const PUSH_USER_KEY = 'pushUserId';

/** 이 기기의 주소를 새로 받아 저장한다. 저장했으면 true. isRenewed면 켰다는 확인 알림이 오지 않는다 */
export const processPushOn = async (worker: ServiceWorkerRegistration, publicKey: string, remindAt: string, isRenewed = false) => {
  // 다른 사람이 켰거나 열쇠가 바뀐 주소, 더는 쓸 수 없는 주소가 남아 있으면 새로 받는다
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  const response = await processRequest('PUT', '/api/push', { ...subscription.toJSON(), remindAt, isRenewed });
  if (response?.ok) localStorage.setItem(PUSH_USER_KEY, localStorage.getItem('userId')!);
  else if (!isRenewed) await subscription.unsubscribe();
  return !!response?.ok;
};

const processRenew = async () => {
  const worker = await processPushWorker();
  if (!worker || Notification.permission !== 'granted') return;
  const userId = localStorage.getItem('userId')!;
  const isTurnedOn = localStorage.getItem(PUSH_USER_KEY) === userId;
  const subscription = await worker.pushManager.getSubscription();
  if (!isTurnedOn && !subscription) return;
  const response = await processRequest('GET', '/api/push');
  if (!response?.ok) return;
  const { publicKey, remindAt, endpoints }: PushSettings = await response.json();
  if (subscription && endpoints.includes(subscription.endpoint)) localStorage.setItem(PUSH_USER_KEY, userId);
  else if (isTurnedOn && publicKey && remindAt) await processPushOn(worker, publicKey, remindAt, true);
};

let renewing: Promise<void> | undefined;

/** 브라우저가 기기의 주소를 바꾸거나 없애면 끄지 않아도 알림이 끊긴다. 앱을 열 때 한 번 확인해 다시 잇는다 */
export const processPushRenew = () => (renewing ??= processRenew().catch((error) => console.error('알림을 다시 잇지 못했습니다', error)));

/** 이 기기의 알림을 끈다. 켜져 있지 않으면 아무 일도 하지 않는다 */
export const processPushOff = async () => {
  localStorage.removeItem(PUSH_USER_KEY);
  const subscription = await (await processPushWorker())?.pushManager.getSubscription();
  if (!subscription) return;
  // 서버에서 지우지 못해도, 기기에서 끄면 서버가 다음에 보낼 때 알고 지운다
  await processRequest('DELETE', '/api/push', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};
