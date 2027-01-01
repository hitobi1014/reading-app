import { useState } from 'react';

/** 체크가 그려지고 줄이 그어진 뒤 잠깐 머무는 시간. 책이 떨어지는 때(index.css의 book)와 같다 */
export const HOLD_MS = 580;

/** 방금 끝낸 것을 끝낸 목록으로 바로 옮기지 않고 잠깐 제자리에 둔다 */
export const useHeld = () => {
  const [heldIds, setHeldIds] = useState<string[]>([]);

  const handleHold = (id: string, ms = HOLD_MS) => {
    setHeldIds((current) => [...current, id]);
    setTimeout(() => setHeldIds((current) => current.toSpliced(current.indexOf(id), 1)), ms);
  };

  return { heldIds, handleHold };
};
