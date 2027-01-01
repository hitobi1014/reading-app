import { useSyncExternalStore } from 'react';

const OFF_KEY = 'isVibrationOff';

const processSubscribe = (onChange: () => void) => {
  addEventListener('storage', onChange);
  return () => removeEventListener('storage', onChange);
};

const processIsOn = () => localStorage.getItem(OFF_KEY) !== 'true';

/** 누를 때 진동할지. 기기마다 달라 계정이 아니라 기기에 저장한다 */
export const useIsVibrationOn = () => useSyncExternalStore(processSubscribe, processIsOn);

export const processSetVibration = (isOn: boolean) => {
  localStorage.setItem(OFF_KEY, String(!isOn));
  // storage 이벤트는 다른 탭에만 오므로 이 탭에는 직접 알린다
  dispatchEvent(new Event('storage'));
};

/** 아이폰처럼 지원하지 않는 기기에는 없다 */
export const canVibrate = 'vibrate' in navigator;

const PATTERNS = { check: 10, add: 8, finish: 20, goal: [12, 50, 24] };

export const processVibrate = (kind: keyof typeof PATTERNS) => {
  if (canVibrate && processIsOn()) navigator.vibrate(PATTERNS[kind]);
};
