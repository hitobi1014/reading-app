import { useLayoutEffect, useRef } from 'react';
import { processIsCalm } from './motion';

type Props = { value: number };

/** 막대와 함께 올라가는 숫자. 화면 낭독기는 마지막 값만 읽는다 */
export const CountUp = ({ value }: Props) => {
  const text = useRef<HTMLSpanElement>(null);
  const before = useRef(value);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = value;
    const element = text.current!;
    const isRising = value > from && !processIsCalm();
    // 올라가던 중에 바뀌었을 수 있어 늘 직접 쓴다
    element.textContent = `${isRising ? from : value}`;
    if (!isRising) return;
    let frame = 0;
    let start = 0;
    const handleFrame = (now: number) => {
      start ||= now;
      // Bar와 같은 때에 시작하고 끝난다
      const progress = Math.min(1, Math.max(0, (now - start - 200) / 500));
      element.textContent = `${progress < 1 ? Math.floor(from + (value - from) * (1 - (1 - progress) ** 3)) : value}`;
      if (progress < 1) frame = requestAnimationFrame(handleFrame);
    };
    frame = requestAnimationFrame(handleFrame);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span className="sr-only">{value}</span>
      <span ref={text} aria-hidden="true">
        {value}
      </span>
    </>
  );
};
