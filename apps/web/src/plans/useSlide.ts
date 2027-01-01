import { useLayoutEffect, useRef } from 'react';
import { EASE_OUT, processIsCalm } from '@/components/motion';

/** 방금 화살표를 눌러 넘겼는지. 키보드로 넘기면 움직이지 않는다 */
let isClicked = false;

export const processKeepClick = (value: boolean) => {
  isClicked = value;
};

/** 기간을 넘기면 넘긴 방향에서 내용이 밀려 들어온다. 내용을 불러온 뒤에 움직인다 */
export const useSlide = (startOn: string, isLoaded: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(startOn);

  useLayoutEffect(() => {
    if (!isLoaded || shown.current === startOn) return;
    const distance = startOn > shown.current ? 24 : -24;
    shown.current = startOn;
    if (!isClicked) return;
    isClicked = false;
    ref.current?.animate(
      { opacity: [0, 1], translate: [processIsCalm() ? '0' : `${distance}px`, '0'] },
      { duration: 180, easing: EASE_OUT },
    );
  }, [startOn, isLoaded]);

  return ref;
};
