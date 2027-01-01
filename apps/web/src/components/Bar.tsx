import { useLayoutEffect, useRef } from 'react';
import { EASE_OUT, processIsCalm } from './motion';

type Props = {
  percent: number;
  /** 다 채웠을 때 빛이 한 번 지나가게 한다 */
  hasShine?: boolean;
};

/** 늘어난 만큼 나아가는 진행 막대. 줄어들 때와 처음 보일 때는 움직이지 않는다 */
export const Bar = ({ percent, hasShine }: Props) => {
  const fill = useRef<HTMLSpanElement>(null);
  const added = useRef<HTMLSpanElement>(null);
  const before = useRef(percent);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = percent;
    if (percent <= from || processIsCalm()) return;
    // 기록 창이 내려간 뒤에 움직인다
    const timing = { delay: 200, easing: EASE_OUT, fill: 'backwards' } as const;
    const place = { left: `${from}%`, width: `${percent - from}%` };
    const motions = [
      fill.current!.animate({ width: [`${from}%`, `${percent}%`] }, { ...timing, duration: 500 }),
      added.current!.animate(
        [
          { ...place, opacity: 0, scale: '0 1' },
          { ...place, opacity: 1, scale: '1 1', offset: 0.5 },
          { ...place, opacity: 0, scale: '1 1' },
        ],
        { ...timing, duration: 900 },
      ),
    ];
    return () => motions.forEach((motion) => motion.cancel());
  }, [percent]);

  return (
    <span
      aria-hidden="true"
      data-full={hasShine && percent >= 100}
      className={`relative block h-2 overflow-hidden rounded-sm bg-muted ${hasShine ? 'shine' : ''}`}
    >
      <span ref={fill} className="block h-full bg-primary" style={{ width: `${percent}%` }} />
      <span ref={added} className="absolute inset-y-0 origin-left bg-moon opacity-0" />
    </span>
  );
};
