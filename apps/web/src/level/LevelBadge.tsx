import { Link } from 'react-router';
import { NewDot } from '@/updates/NewDot';
import { LevelIcon } from './LevelIcon';
import type { useLevel } from './useLevel';

type Props = { level: NonNullable<ReturnType<typeof useLevel>['level']> };

/** 날짜 옆의 작은 레벨. 오른쪽 열이 있는 넓은 화면에서는 LevelLink가 대신한다 */
export const LevelBadge = ({ level: { level, seenLevel, badges } }: Props) => (
  <Link
    to="/me"
    onClick={() => scrollTo(0, 0)}
    className="ml-auto flex min-h-12 items-center gap-2 rounded-md px-1 font-semibold whitespace-nowrap outline-ring focus-visible:outline-3 @min-[68rem]:hidden"
  >
    <span className="relative">
      <LevelIcon level={level} className="w-8" />
      {(level > seenLevel || badges.some(({ isSeen }) => !isSeen)) && <NewDot className="absolute top-1 -right-1" />}
    </span>
    레벨 {level}
  </Link>
);
