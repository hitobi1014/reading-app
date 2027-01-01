import { useLayoutEffect, useRef } from 'react';
import type { StudyDetail } from './study';

type Props = { total: number; logs: StudyDetail['logs'] };

/** 챕터나 강의의 번호 칸. 새로 끝낸 칸은 차례로 찬다 */
export const StudyCells = ({ total, logs }: Props) => {
  const list = useRef<HTMLOListElement>(null);
  const numbers = Array.from({ length: total }, (_, index) => index + 1);
  const done = numbers.filter((number) =>
    logs.some(({ startValue, endValue }) => startValue !== null && endValue !== null && startValue <= number && number <= endValue),
  );
  const before = useRef(done);

  useLayoutEffect(() => {
    const added = done.filter((number) => !before.current.includes(number));
    before.current = done;
    const motions = added.map((number, index) =>
      list.current!.children[number - 1].animate(
        [{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }, {}],
        // 기록 창이 내려간 뒤에 시작하고, 칸이 많아도 오래 걸리지 않게 한다
        { delay: 200 + index * Math.min(30, 400 / added.length), duration: 200, fill: 'backwards' },
      ),
    );
    return () => motions.forEach((motion) => motion.cancel());
  }, [done.join()]);

  return (
    <ol ref={list} className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1">
      {numbers.map((number) => (
        <li
          key={number}
          className={`grid h-7 place-items-center rounded-sm text-sm font-semibold tabular-nums ${done.includes(number) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
        >
          {number}
          {done.includes(number) && <span className="sr-only"> 끝냄</span>}
        </li>
      ))}
    </ol>
  );
};
