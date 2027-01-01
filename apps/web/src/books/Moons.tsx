import { useState } from 'react';

type Props = { rating: number | null };

/** 달 다섯 개로 보여 주는 별점. 0.5점은 반달이다. 점수를 바꾸면 달이 왼쪽부터 차오른다 */
export const Moons = ({ rating }: Props) => {
  const score = rating ?? 0;
  const [{ now, before }, setScores] = useState({ now: score, before: score });
  if (now !== score) setScores({ now: score, before: now });

  return (
    <span aria-hidden="true" className="grid grid-cols-5 text-moon-line">
      {[0, 1, 2, 3, 4].map((index) => (
        <svg key={index} viewBox="0 0 24 24" className="w-full">
          <g
            className="transition-[clip-path] duration-200 ease-out motion-reduce:transition-none"
            style={{
              clipPath: `inset(0 ${100 - Math.min(1, Math.max(0, score - index)) * 100}% 0 0)`,
              transitionDelay: `${Math.max(0, index - Math.floor(before)) * 40}ms`,
            }}
          >
            <circle cx="12" cy="12" r="9" className="fill-moon" />
            <g className="fill-moon-line dark:fill-card" opacity="0.3">
              <circle cx="8.5" cy="9.5" r="1.8" />
              <circle cx="9.5" cy="15.5" r="1.1" />
              <circle cx="15" cy="13" r="2.2" />
            </g>
          </g>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ))}
    </span>
  );
};
