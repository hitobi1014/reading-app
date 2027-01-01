import { useLayoutEffect, useRef } from 'react';
import { EASE_OUT, processIsCalm } from '@/components/motion';

/** 화면에 들어올 때 한 번 막대가 차례로 자란다. data-bar에 자라는 방향(x, y)을 적는다 */
export const useGrow = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    if (!ref.current || processIsCalm()) return;
    const motions = [...ref.current.querySelectorAll<HTMLElement>('[data-bar]')].map((bar, index) => {
      const motion = bar.animate(
        { scale: [bar.dataset.bar === 'x' ? '0 1' : '1 0', '1 1'] },
        { duration: 400, delay: index * 24, easing: EASE_OUT, fill: 'backwards' },
      );
      // 보일 때까지 바닥에 둔다
      motion.pause();
      return motion;
    });
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return;
        motions.forEach((motion) => motion.play());
        observer.disconnect();
      },
      { threshold: 0.3 },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      motions.forEach((motion) => motion.cancel());
    };
  }, []);

  return ref;
};
