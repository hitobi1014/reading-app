import { useSyncExternalStore } from 'react';

const HIDDEN_KEY = 'isFeedbackButtonHidden';

const processSubscribe = (onChange: () => void) => {
  addEventListener('storage', onChange);
  return () => removeEventListener('storage', onChange);
};

/** 폰 화면에 떠 있는 의견 버튼을 보일지. 기기마다 화면 크기가 달라 계정이 아니라 기기에 저장한다 */
export const useIsFeedbackButtonShown = () =>
  useSyncExternalStore(processSubscribe, () => localStorage.getItem(HIDDEN_KEY) !== 'true');

export const processSetFeedbackButton = (isShown: boolean) => {
  localStorage.setItem(HIDDEN_KEY, String(!isShown));
  // storage 이벤트는 다른 탭에만 오므로 이 탭에는 직접 알린다
  dispatchEvent(new Event('storage'));
};
