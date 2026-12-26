import {
  Atom,
  BookCheck,
  BookOpen,
  Brain,
  Brush,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  Coins,
  Cpu,
  Feather,
  Gem,
  Landmark,
  Laugh,
  Library,
  type LucideIcon,
  NotebookPen,
  PenLine,
  Scale,
  Sprout,
  SquareLibrary,
  UserRoundPen,
  Weight,
} from 'lucide-react';
import { BOOK_GENRES } from '@/books/book';

type Badge = { name: string; condition: string; Icon: LucideIcon };

export const BADGE_GROUPS: { title: string; badges: Record<string, Badge> }[] = [
  {
    title: '시작',
    badges: {
      FIRST_LOG: { name: '첫 장', condition: '첫 독서 기록', Icon: BookOpen },
      FIRST_NOTE: { name: '첫 밑줄', condition: '첫 메모', Icon: PenLine },
      FIRST_FINISH: { name: '마지막 장', condition: '첫 완독', Icon: BookCheck },
    },
  },
  {
    title: '꾸준함',
    badges: {
      STREAK_7: { name: '한 주의 독자', condition: '7일 이어서 읽기', Icon: CalendarCheck },
      STREAK_30: { name: '한 달의 독자', condition: '30일 이어서 읽기', Icon: CalendarDays },
      STREAK_100: { name: '백 일의 독자', condition: '100일 이어서 읽기', Icon: CalendarHeart },
    },
  },
  {
    title: '완독',
    badges: {
      FINISH_10: { name: '첫 번째 칸', condition: '10권 완독', Icon: SquareLibrary },
      FINISH_30: { name: '꽉 찬 책장', condition: '30권 완독', Icon: Library },
      FINISH_50: { name: '작은 도서관', condition: '50권 완독', Icon: Landmark },
    },
  },
  {
    title: '특별',
    badges: {
      THICK_BOOK: { name: '벽돌 책', condition: '500쪽 이상 책 완독', Icon: Weight },
      SAME_AUTHOR: { name: '단골 작가', condition: '한 작가의 책 3권 완독', Icon: UserRoundPen },
      NOTE_100: { name: '문장 수집가', condition: '메모 100개', Icon: NotebookPen },
      SPECIALIST: { name: '스페셜리스트', condition: '장르 7종에서 배지 받기', Icon: Gem },
    },
  },
];

export const GENRE_BADGES: Record<(typeof BOOK_GENRES)[number]['value'], { name: string; Icon: LucideIcon }> = {
  LITERATURE: { name: '나도 셰익스피어', Icon: Feather },
  HUMANITIES: { name: '나도 소크라테스', Icon: Brain },
  HISTORY: { name: '나도 헤로도토스', Icon: Landmark },
  SOCIETY: { name: '나도 루소', Icon: Scale },
  ECONOMY: { name: '나도 애덤 스미스', Icon: Coins },
  SCIENCE: { name: '나도 에디슨', Icon: Atom },
  IT: { name: '나도 앨런 튜링', Icon: Cpu },
  ART: { name: '나도 다빈치', Icon: Brush },
  SELF_HELP: { name: '나도 프랭클린', Icon: Sprout },
  COMIC: { name: '나도 디즈니', Icon: Laugh },
};

/** SCIENCE_10처럼 장르별 배지면 장르의 이름에 권수를 붙인다 */
export const processBadge = (key: string) => {
  const badge = BADGE_GROUPS.map(({ badges }) => badges[key]).find(Boolean);
  if (badge) return badge;
  const genre = BOOK_GENRES.find(({ value }) => key.startsWith(`${value}_`))!;
  const count = key.slice(genre.value.length + 1);
  return {
    ...GENRE_BADGES[genre.value],
    name: `${GENRE_BADGES[genre.value].name} ${count}권`,
    condition: `${genre.label} ${count}권 완독`,
  };
};
