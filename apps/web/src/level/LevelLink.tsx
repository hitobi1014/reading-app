import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LevelIcon } from './LevelIcon';
import type { useLevel } from './useLevel';
import { XpBar } from './XpBar';

type Props = { level: NonNullable<ReturnType<typeof useLevel>['level']> };

/** 홈이 3열일 때 오른쪽 열의 레벨 요약. 새 소식은 창을 띄우지 않고 여기에 글로 알린다 */
export const LevelLink = ({ level: { level, seenLevel, xp, startXp, nextXp, quests, badges } }: Props) => {
  const doneCount = quests.filter(({ value, target }) => value >= target).length;
  return (
    <Link
      to="/me"
      onClick={() => scrollTo(0, 0)}
      className="hidden items-center gap-4 rounded-md border bg-card px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3 @min-[68rem]:flex"
    >
      <LevelIcon level={level} className="w-12 shrink-0" />
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="font-semibold">
          {level > seenLevel
            ? `레벨 ${level}에 올랐어요!`
            : badges.some(({ isSeen }) => !isSeen)
              ? '새 배지를 받았어요!'
              : `레벨 ${level}`}
        </span>
        <XpBar xp={xp} startXp={startXp} nextXp={nextXp} />
        <span className="text-sm text-muted-foreground tabular-nums">
          이번 주 퀘스트 {quests.length}개 중 {doneCount}개 완료
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="text-muted-foreground" />
    </Link>
  );
};
