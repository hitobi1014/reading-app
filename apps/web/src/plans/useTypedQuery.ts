import { useEffect, useState } from 'react';

const TYPING_MS = 300;

/** 글자마다 찾지 않고 잠깐 멈췄을 때 찾을 말을 바꾼다 */
export const useTypedQuery = (first = '') => {
  const [text, setText] = useState(first);
  const [query, setQuery] = useState(first);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), text.trim() ? TYPING_MS : 0);
    return () => clearTimeout(timer);
  }, [text]);

  return { text, setText, query };
};
