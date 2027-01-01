import type { ReactNode } from 'react';

const INK = '#40303B';
const CREAM = '#FFFDF6';
const GOLD = '#FFC36B';

/** 3레벨마다 바뀌는 그림. 64x64 칸에 그린다 */
const STAGES: { name: string; ring: string; art: ReactNode }[] = [
  {
    name: '종이 한 장',
    ring: '#8A9A97',
    art: (
      <>
        <path d="M16 8H40L50 18V56H16Z" fill={CREAM} />
        <path d="M40 8V18H50" fill="#D5DEDC" />
        <path d="M23 28H43M23 36H43M23 44H35" />
      </>
    ),
  },
  {
    name: '책갈피',
    ring: '#5C86C9',
    art: (
      <>
        <path d="M20 14H44V58L32 48L20 58Z" fill="#5C86C9" />
        <path d="M32 14C26 10 28 4 32 4C36 4 38 10 32 14Z" fill={GOLD} />
        <path d="M27 24H37" stroke={CREAM} />
      </>
    ),
  },
  {
    name: '얇은 책',
    ring: '#3F9C8F',
    art: (
      <>
        <path d="M32 18C24 12 14 12 6 14V50C14 48 24 48 32 54C40 48 50 48 58 50V14C50 12 40 12 32 18Z" fill={CREAM} />
        <path d="M32 18V54" />
        <path
          d="M13 24C18 23 22 24 26 26M13 33C18 32 22 33 26 35M51 24C46 23 42 24 38 26M51 33C46 32 42 33 38 35"
          stroke="#3F9C8F"
        />
      </>
    ),
  },
  {
    name: '양장본',
    ring: '#8E6BB8',
    art: (
      <>
        <path d="M14 8H50V48H18C15 48 14 50 14 52Z" fill="#8E6BB8" />
        <path d="M50 48V56H18C12 56 12 48 18 48Z" fill={CREAM} />
        <path d="M21 8V48" />
        <path d="M36 17L39 24L46 25L41 30L42 37L36 33L30 37L31 30L26 25L33 24Z" fill={GOLD} strokeWidth="1.6" />
      </>
    ),
  },
  {
    name: '책 더미',
    ring: '#C2703F',
    art: (
      <>
        <rect x="8" y="44" width="48" height="12" fill="#5C86C9" />
        <rect x="14" y="32" width="40" height="12" fill={GOLD} />
        <rect x="9" y="20" width="42" height="12" fill="#C2703F" />
        <path d="M18 20L22 8L56 17L55 20Z" fill="#6FA287" />
        <path d="M16 44V56M22 32V44M17 20V32" />
      </>
    ),
  },
  {
    name: '책장',
    ring: '#D9A441',
    art: (
      <>
        <path d="M10 8H54V56H10Z" fill={INK} />
        <path d="M14 12H50V30H14ZM14 34H50V52H14Z" fill={CREAM} stroke="none" />
        <path d="M17 15H23V30H17ZM39 17H45V30H39ZM25 36H30V52H25Z" fill="#D9A441" stroke="none" />
        <path d="M24 18H29V30H24ZM17 38H24V52H17Z" fill={GOLD} stroke="none" />
        <path d="M30 14H37V30H30ZM34 52L39 37L44 39L40 52Z" fill={INK} stroke="none" />
      </>
    ),
  },
  {
    name: '나만의 서재',
    ring: '#2E7C74',
    art: (
      <>
        <path d="M6 8H28V56H6Z" fill="#2E7C74" />
        <path d="M6 24H28M6 40H28" />
        <path d="M10 13V24M15 11V24M20 14V24M10 30V40M16 28V40M22 30V40M12 45V56M18 46V56" stroke={GOLD} />
        <path d="M46 22V50" />
        <path d="M36 24L40 10H52L56 24Z" fill={GOLD} />
        <path d="M36 56H56V50H36Z" fill={CREAM} />
      </>
    ),
  },
  {
    name: '도서관',
    ring: '#2F5597',
    art: (
      <>
        <path d="M6 24L32 8L58 24Z" fill="#2F5597" />
        <path d="M10 24H54V50H10Z" fill={CREAM} />
        <path d="M17 26V48M27 26V48M37 26V48M47 26V48" strokeWidth="4" stroke="#2F5597" />
        <path d="M6 50H58V57H6Z" fill={GOLD} />
        <circle cx="32" cy="18" r="2.5" fill={GOLD} stroke="none" />
      </>
    ),
  },
  {
    name: '마법서',
    ring: '#6B3FA0',
    art: (
      <>
        <path d="M12 12H48V56H12Z" fill="#6B3FA0" />
        <path d="M18 12V56" />
        <path d="M37 24A11 11 0 1 0 42 41A9 9 0 0 1 37 24Z" fill={GOLD} strokeWidth="1.6" />
        <path d="M48 30H54V38H48" fill={GOLD} />
        <path d="M54 6V14M50 10H58M8 3V9M5 6H11" stroke={GOLD} />
      </>
    ),
  },
  {
    name: '날개 달린 전설의 책',
    ring: '#C98A1B',
    art: (
      <>
        <path d="M20 24C12 10 2 12 0 16C2 22 2 24 6 26C4 30 6 33 10 33C10 37 14 40 20 38Z" fill={CREAM} />
        <path d="M44 24C52 10 62 12 64 16C62 22 62 24 58 26C60 30 58 33 54 33C54 37 50 40 44 38Z" fill={CREAM} />
        <path d="M18 18H46V56H18Z" fill="#B8474A" />
        <path d="M23 18V56" />
        <path d="M34.5 27L37 33L43 33.5L38.5 37.5L40 44L34.5 40.5L29 44L30.5 37.5L26 33.5L32 33Z" fill={GOLD} strokeWidth="1.6" />
        <path d="M22 12L24 3L29 8L32 1L35 8L40 3L42 12Z" fill={GOLD} />
      </>
    ),
  },
];

const processStage = (level: number) => STAGES[Math.floor((level - 1) / 3)];

export const processLevelName = (level: number) => processStage(level).name;

type Props = {
  level: number;
  className: string;
  /** 방금 오른 레벨이면 새 별이 도장처럼 찍힌다 */
  isNew?: boolean;
};

/** 레벨을 나타내는 유리 간판. 같은 그림 안에서는 별이 1개부터 3개까지 늘어난다 */
export const LevelIcon = ({ level, className, isNew = false }: Props) => {
  const { ring, art } = processStage(level);
  const starCount = ((level - 1) % 3) + 1;
  return (
    <svg viewBox="0 -28 100 126" aria-hidden="true" className={className}>
      <circle cx="50" cy="50" r="47" fill={ring} />
      <circle cx="50" cy="50" r="40" fill="#FFF3DC" />
      <path d="M50 10A40 40 0 0 1 90 50A40 40 0 0 1 50 90Z" fill="#FBE3BC" />
      <g transform="translate(20 19.5) scale(0.94)" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        {art}
      </g>
      {Array.from({ length: starCount }, (_, index) => (
        <g key={index} transform={`translate(${50 + (index - (starCount - 1) / 2) * 28} -13)`}>
          <path
            className={isNew && index === starCount - 1 ? 'star-stamp' : ''}
            d="M0 -12L3.4 -4.7L11.4 -3.7L5.5 1.8L7.1 9.7L0 5.8L-7.1 9.7L-5.5 1.8L-11.4 -3.7L-3.4 -4.7Z"
            fill={GOLD}
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  );
};
