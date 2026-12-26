type Props = { rating: number | null };

/** 달 다섯 개로 보여 주는 별점. 0.5점은 반달이다 */
export const Moons = ({ rating }: Props) => (
  <span aria-hidden="true" className="grid grid-cols-5 text-moon-line">
    {[1, 2, 3, 4, 5].map((value) => (
      <svg key={value} viewBox="0 0 24 24" className="w-full">
        {(rating ?? 0) >= value - 0.5 && (
          <>
            <path
              d={(rating ?? 0) >= value ? 'M12 3a9 9 0 0 1 0 18a9 9 0 0 1 0-18z' : 'M12 3a9 9 0 0 0 0 18z'}
              className="fill-moon"
            />
            <g className="fill-moon-line dark:fill-card" opacity="0.3">
              <circle cx="8.5" cy="9.5" r="1.8" />
              <circle cx="9.5" cy="15.5" r="1.1" />
              {(rating ?? 0) >= value && <circle cx="15" cy="13" r="2.2" />}
            </g>
          </>
        )}
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ))}
  </span>
);
