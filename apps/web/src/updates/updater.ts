/** 설정에서 받은 새 버전을 바로 바꿔 달라고 AppUpdater에 알리는 이벤트 */
export const APPLY_EVENT = 'apply-update';

const INSTALL_TIMEOUT = 60_000;

/** 이벤트가 와서 isDone이 참이 될 때까지 기다린다. 이미 참이면 바로 끝난다 */
export const processWait = (target: EventTarget, type: string, isDone: () => boolean, timeout: number) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${type}을 기다리다 시간이 지났습니다`)), timeout);
    const handleEvent = () => {
      if (!isDone()) return;
      clearTimeout(timer);
      target.removeEventListener(type, handleEvent);
      resolve();
    };
    target.addEventListener(type, handleEvent);
    handleEvent();
  });

/** 새 버전이 있는지 확인하고, 있으면 다 받을 때까지 기다린다. 받지 못하면 실패한다 */
export const processDownload = async (registration: ServiceWorkerRegistration) => {
  await registration.update();
  const worker = registration.installing;
  if (!worker) return;
  await processWait(worker, 'statechange', () => worker.state !== 'installing', INSTALL_TIMEOUT);
  if (worker.state === 'redundant') throw new Error('새 버전을 받지 못했습니다');
};
