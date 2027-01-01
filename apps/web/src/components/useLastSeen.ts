import { useEffect, useState } from 'react';

/** 이 기기에서 지난번에 본 값. 한 번만 보여 줄 움직임에 쓴다. now가 있으면 다음에 볼 때를 위해 저장한다 */
export const useLastSeen = (key: string, now: string | null) => {
  const [seen] = useState(() => localStorage.getItem(key));

  useEffect(() => {
    if (now) localStorage.setItem(key, now);
  }, [now]);

  return seen;
};
