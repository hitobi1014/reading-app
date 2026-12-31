import { useState } from 'react';

/** 목록을 펼쳤는지, 캘린더에 무엇을 보이는지처럼 켜고 끄는 것을 기기에 저장해 다음에 열 때도 그대로 둔다 */
export const useFold = (key: string, isOpenAtFirst: boolean) => {
  const [isOpen, setIsOpen] = useState(() => (localStorage.getItem(key) ?? String(isOpenAtFirst)) === 'true');

  const handleChange = (next: boolean) => {
    localStorage.setItem(key, String(next));
    setIsOpen(next);
  };

  return [isOpen, handleChange] as const;
};
