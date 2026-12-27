import { useEffect, useState } from 'react';
import { processRequest } from '@/offline';

export const START_STEPS = [
  {
    key: 'TASK',
    title: '할 일 하나 추가하기',
    text: '오늘 하고 싶은 일이면 충분해요',
    line: '반가워요! 할 일부터 하나 적어 볼까요?',
  },
  {
    key: 'GOAL',
    title: '목표나 습관 만들기',
    text: '끝이 있으면 프로젝트, 없으면 습관이에요',
    line: '잘했어요! 이번에는 이루고 싶은 것을 하나 정해 봐요.',
    to: '/goals',
  },
  {
    key: 'BOOK',
    title: '읽는 책 등록하기',
    text: '제목으로 찾아 바로 추가해요',
    line: '좋아요. 요즘 읽는 책도 알려 주세요.',
    to: '/library/add',
  },
  {
    key: 'PUSH',
    title: '알림 켜기',
    text: '정한 시각에 할 일을 알려 드려요',
    line: '거의 다 했어요. 알림을 켜 두면 잊지 않게 알려 드릴게요.',
    to: '/settings#push',
  },
] as const;

export type Start = { isHidden: boolean } & Record<(typeof START_STEPS)[number]['key'], boolean>;

/** 시작하기 안내에서 어디까지 해 봤는지. deps의 값이 바뀌면 다시 불러온다 */
export const useStart = (deps: unknown[]) => {
  const [start, setStart] = useState<Start | null>(null);

  const processLoad = async () => {
    // 불러오지 못하면 안내만 빠지고, 연결이 끊긴 것은 오늘 화면의 다른 카드가 알려 준다
    const response = await fetch('/api/me/guide').catch(() => null);
    if (!response?.ok) return;
    const loaded: Start = await response.json();
    // 방금 다 했으면 이 화면을 떠날 때까지는 다 한 모습을 보여 준다
    setStart((current) => (current && !current.isHidden && loaded.isHidden ? { ...loaded, isHidden: false } : loaded));
    if (!loaded.isHidden && START_STEPS.every(({ key }) => loaded[key])) void processRequest('PUT', '/api/me/guide/hidden');
  };

  useEffect(() => {
    void processLoad();
  }, deps);

  const handleHide = async () => {
    const response = await processRequest('PUT', '/api/me/guide/hidden');
    if (response?.ok) setStart(null);
    return !!response?.ok;
  };

  const shown = start && !start.isHidden ? start : null;
  /** 단추가 대신 해 줄 말. 안내가 없으면 비어 있다 */
  const line = shown && (START_STEPS.find(({ key }) => !shown[key])?.line ?? '다 해 봤네요! 이제 하루에 하나씩 채워 가요.');
  return { start: shown, line, handleHide };
};
