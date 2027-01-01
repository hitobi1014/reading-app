import { type MouseEvent, useLayoutEffect, useRef } from 'react';
import { EASE_IN_OUT, processIsCalm } from './motion';

/** 누르기 전에 표시가 있던 자리. 보기마다 화면이 달라 새로 그려지므로 여기에 남긴다 */
let from: DOMRect | null = null;

/** 보기 이름이 늘어선 nav의 onClick에 넣는다. 단축키로 옮기면 불리지 않아 움직이지 않는다 */
export const handleTabClick = ({ currentTarget, target }: MouseEvent<HTMLElement>) => {
  const link = (target as HTMLElement).closest('a');
  from = link && !link.ariaCurrent ? currentTarget.querySelector('[data-mark]')!.getBoundingClientRect() : null;
};

/** 고른 보기에 깔리는 색이나 밑줄. 앞에 고른 자리에서 옮겨 온다. 부모는 relative isolate로 둔다 */
export const TabMark = ({ className }: { className: string }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (from && !processIsCalm()) {
      const to = ref.current!.getBoundingClientRect();
      ref.current!.animate(
        { translate: [`${from.left - to.left}px`, '0'], width: [`${from.width}px`, `${to.width}px`] },
        { duration: 200, easing: EASE_IN_OUT },
      );
    }
    from = null;
  }, []);

  return <span ref={ref} data-mark aria-hidden="true" className={`absolute left-0 -z-10 w-full bg-primary ${className}`} />;
};
