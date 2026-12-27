import { useState } from 'react';

/** 목록을 펼쳤는지를 기기에 저장해 다음에 열 때도 그대로 둔다 */
export const useFold = (key: string, isOpenAtFirst: boolean) => {
  const [isOpen, setIsOpen] = useState(() => (localStorage.getItem(key) ?? String(isOpenAtFirst)) === 'true');

  const handleChange = (next: boolean) => {
    localStorage.setItem(key, String(next));
    setIsOpen(next);
  };

  return [isOpen, handleChange] as const;
};
