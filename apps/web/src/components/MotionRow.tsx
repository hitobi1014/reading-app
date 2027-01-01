import { type ComponentProps, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { processFoldMotion } from './motion';

type Motion = 'enter' | 'leave';

/** 한꺼번에 이보다 많이 바뀌면 걸러 보거나 다른 목록으로 바꾼 것이라 움직이지 않는다 */
const MAX_COUNT = 5;

/** 목록에 새로 들어온 줄을 표시하고, 빠진 줄은 접히는 동안 제자리에 남긴다. isStill이면 표시하지 않는다 */
export const useMotionRows = <T extends { id: string }>(items: T[], isStill = false) => {
  const [before, setBefore] = useState(items);
  const [rows, setRows] = useState<{ item: T; motion?: Motion }[]>(() => items.map((item) => ({ item })));

  if (before !== items) {
    setBefore(items);
    const ids = new Set(items.map(({ id }) => id));
    const entered = items.filter(({ id }) => !before.some((item) => item.id === id));
    const left = before.filter(({ id }) => !ids.has(id));
    const canMove = !isStill && entered.length <= MAX_COUNT && left.length <= MAX_COUNT;
    const next: typeof rows = items.map((item) => ({
      item,
      // 벌어지는 중에 목록을 새로 불러와도 끊기지 않게 표시를 남겨 둔다
      motion: rows.some((row) => row.item.id === item.id && row.motion === 'enter') || (canMove && entered.includes(item)) ? 'enter' : undefined,
    }));
    if (canMove) {
      rows.forEach(({ item }, index) => {
        if (ids.has(item.id)) return;
        // 바로 앞에 있던 줄의 뒤에 둔다
        const previous = rows[index - 1]?.item.id;
        next.splice(next.findIndex((row) => row.item.id === previous) + 1, 0, { item, motion: 'leave' });
      });
    }
    setRows(next);
  }

  const handleLeft = (id: string) => setRows((current) => current.filter(({ item, motion }) => item.id !== id || motion !== 'leave'));

  return { rows, handleLeft };
};

type Props = Omit<ComponentProps<'li'>, 'ref'> & {
  ref?: (node: HTMLLIElement | null) => void;
  motion?: Motion;
  onLeft: () => void;
};

/** useMotionRows가 알려 준 대로 벌어지거나 접히는 줄 */
export const MotionRow = ({ ref, motion, onLeft, ...props }: Props) => {
  const row = useRef<HTMLLIElement>(null);
  const handleRef = useCallback(
    (node: HTMLLIElement | null) => {
      row.current = node;
      ref?.(node);
    },
    [ref],
  );

  useLayoutEffect(() => {
    if (!motion) return;
    const animation = processFoldMotion(row.current!, motion === 'enter');
    if (motion === 'leave') animation.onfinish = onLeft;
    return () => animation.cancel();
  }, [motion]);

  return <li ref={handleRef} {...props} inert={motion === 'leave'} />;
};
