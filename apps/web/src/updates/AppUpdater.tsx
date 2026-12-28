import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { APPLY_EVENT, processDownload, processWait } from './updater';

const CHECK_INTERVAL = 60 * 60 * 1000;
// 바뀌는 순간이 깜박임으로 느껴지지 않게 안내를 보여 주는 시간
const MIN_SHOWN_TIME = 800;
const SWITCH_TIMEOUT = 10_000;

/**
 * 새 버전을 뒤에서 받아 두었다가 하던 일을 방해하지 않을 때 바꾼다.
 * 앱을 막 열었거나 다시 돌아왔을 때, 화면을 옮길 때가 그때다. 쓰던 글이나 열린 창이 있으면 다음으로 미룬다
 */
export const AppUpdater = () => {
  const { pathname } = useLocation();
  const [state, setState] = useState<'idle' | 'updating' | 'failed'>('idle');
  const stateRef = useRef(state);
  const registration = useRef<ServiceWorkerRegistration>(undefined);
  /** 다른 탭에서 먼저 바꿔서 이 탭만 이전 화면인 상태 */
  const isReplaced = useRef(false);
  /** 앱을 열거나 돌아온 뒤에 무언가 눌렀는지 */
  const isTouched = useRef(false);
  const editedFields = useRef(new Set<HTMLElement>());

  const processState = (next: typeof state) => {
    stateRef.current = next;
    setState(next);
  };

  const processUpdate = async () => {
    processState('updating');
    try {
      const current = registration.current!;
      const shown = new Promise((resolve) => setTimeout(resolve, MIN_SHOWN_TIME));
      // 받다가 실패했으면 처음부터 다시 받는다
      if (!current.waiting && !isReplaced.current) await processDownload(current);
      await shown;
      if (current.waiting) {
        current.waiting.postMessage({ type: 'SKIP_WAITING' });
        await processWait(navigator.serviceWorker, 'controllerchange', () => isReplaced.current, SWITCH_TIMEOUT);
      }
      location.reload();
    } catch (error) {
      console.error(error);
      processState('failed');
    }
  };

  const processAutoUpdate = () => {
    if (stateRef.current !== 'idle' || (!registration.current?.waiting && !isReplaced.current)) return;
    const isEditing = [...editedFields.current].some(
      (field) =>
        field.isConnected &&
        (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
          ? !!field.textContent
          : field.type === 'file' || !!field.value),
    );
    // 저절로 뜨는 사용 방법 말풍선도 role이 dialog라, 대화상자와 바텀시트만 본다
    if (isEditing || document.querySelector('[data-slot=dialog-content], [data-slot=sheet-content]')) return;
    void processUpdate();
  };

  useEffect(() => {
    // 개발 서버에는 서비스 워커가 없고, http 주소에서는 쓸 수 없다
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const wasControlled = !!serviceWorker.controller;

    const handleFound = () => {
      const worker = registration.current?.installing;
      // 처음 설치하는 것은 업데이트가 아니다
      if (!worker || !wasControlled) return;
      let isInstalled = false;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') {
          isInstalled = true;
          if (!isTouched.current) processAutoUpdate();
        }
        // 연결이 끊겨 못 받은 것은 다시 연결된 뒤에 저절로 받는다
        if (worker.state === 'redundant' && !isInstalled && navigator.onLine) processState('failed');
      });
    };
    const handleReplaced = () => {
      if (!wasControlled) return;
      isReplaced.current = true;
      if (!isTouched.current) processAutoUpdate();
    };
    // 연결이 없어 확인하지 못한 것은 다음에 다시 확인하면 된다
    const handleCheck = () => void registration.current?.update().catch(() => null);
    const handleVisible = () => {
      if (document.visibilityState !== 'visible') return;
      isTouched.current = false;
      processAutoUpdate();
      if (stateRef.current !== 'updating') handleCheck();
    };
    const handleTouch = ({ target }: Event) => {
      isTouched.current = true;
      // 사진을 고르러 나갔다 돌아온 사이에 새로고침하면 고른 사진이 사라진다
      if (target instanceof HTMLInputElement && target.type === 'file') editedFields.current.add(target);
    };
    const handleInput = ({ target }: Event) => {
      if (target instanceof HTMLInputElement && ['checkbox', 'radio', 'range'].includes(target.type)) return;
      if (target instanceof HTMLElement) editedFields.current.add(target);
    };

    const processRegister = async () => {
      const registered = await serviceWorker.register('/sw.js');
      registration.current = registered;
      registered.addEventListener('updatefound', handleFound);
      if (registered.installing) handleFound();
      // 지난번에 받아 두고 바꾸지 못한 것이 있으면 열자마자 바꾼다
      if (!isTouched.current) processAutoUpdate();
    };
    processRegister().catch((error) => console.error(error));

    const timer = setInterval(handleCheck, CHECK_INTERVAL);
    serviceWorker.addEventListener('controllerchange', handleReplaced);
    document.addEventListener('visibilitychange', handleVisible);
    for (const type of ['click', 'keydown']) addEventListener(type, handleTouch, true);
    addEventListener('input', handleInput, true);
    addEventListener(APPLY_EVENT, processUpdate);
    return () => {
      clearInterval(timer);
      registration.current?.removeEventListener('updatefound', handleFound);
      serviceWorker.removeEventListener('controllerchange', handleReplaced);
      document.removeEventListener('visibilitychange', handleVisible);
      for (const type of ['click', 'keydown']) removeEventListener(type, handleTouch, true);
      removeEventListener('input', handleInput, true);
      removeEventListener(APPLY_EVENT, processUpdate);
    };
  }, []);

  useEffect(processAutoUpdate, [pathname]);

  return (
    <>
      {/* 바뀌는 동안 누른 것은 저장되지 않을 수 있어 화면 전체를 덮는다 */}
      {state === 'updating' && <div className="fixed inset-0 z-50 bg-black/50" />}
      <div
        role="status"
        className="fixed right-4 bottom-36 left-4 z-50 ml-auto max-w-sm empty:hidden sm:left-auto sm:w-96 md:bottom-6"
      >
        {state !== 'idle' && (
          <div className="grid gap-3 rounded-md border bg-card p-4 shadow-lg">
            {state === 'updating' ? (
              <p className="flex items-center gap-3 font-semibold">
                <LoaderCircle aria-hidden="true" className="size-6 shrink-0 animate-spin text-primary" />새 버전으로
                업데이트하고 있어요
              </p>
            ) : (
              <>
                <div>
                  <p className="font-semibold">새 버전으로 바꾸지 못했어요</p>
                  <p className="text-sm text-muted-foreground">
                    쓰던 내용이 있으면 저장하고, 연결을 확인한 뒤 눌러 주세요.
                  </p>
                </div>
                <Button type="button" onClick={processUpdate}>
                  지금 업데이트
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};
