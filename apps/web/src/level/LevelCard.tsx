import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { processIsCalm } from '@/components/motion';
import { Card, CardContent } from '@/components/ui/card';
import { Raccoon } from '@/Raccoon';
import { processVibrate } from '@/vibration';
import { processBadge } from './badge';
import { BadgeIcon } from './BadgeIcon';
import { LevelIcon, processLevelName } from './LevelIcon';
import { type useLevel } from './useLevel';
import { XpBar } from './XpBar';

/** 새 별이 찍히는 때. index.css의 star-stamp와 같다 */
const STAMP_MS = 616;
/** 이보다 많은 새 배지는 이름으로만 알린다 */
const MAX_ICON_COUNT = 5;

type Props = { level: NonNullable<ReturnType<typeof useLevel>['level']> };

export const LevelCard = ({ level: { level, seenLevel, xp, nextXp, startXp, badges } }: Props) => {
  const newBadges = badges.filter(({ earnedAt, isSeen }) => earnedAt && !isSeen);
  const isLevelUp = level > seenLevel;
  const [isHappy, setIsHappy] = useState(processIsCalm);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsHappy(true);
      if (isLevelUp) processVibrate('finish');
    }, STAMP_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Card>
      <CardContent className="gap-4">
        {(isLevelUp || newBadges.length > 0) && (
          <div className="flex items-center gap-4 border-b pb-4">
            <span className={`shrink-0 ${isHappy ? 'raccoon-hop' : ''}`}>
              <Raccoon level={level} isHappy={isHappy} className="h-36" />
            </span>
            <div className="grid min-w-0 gap-1">
              {isLevelUp && <p className="text-xl font-semibold">레벨 {level}에 올랐어요!</p>}
              {newBadges.length > 0 && (
                <>
                  <p>새 배지 {newBadges.length}개를 받았어요.</p>
                  <span className="flex flex-wrap gap-2 py-1">
                    {newBadges.slice(0, MAX_ICON_COUNT).map(({ key }, index) => (
                      <BadgeIcon key={key} Icon={processBadge(key).Icon} isEarned delay={(isLevelUp ? 1000 : 200) + index * 120} />
                    ))}
                  </span>
                  <p className="text-sm text-muted-foreground">
                    {newBadges
                      .slice(0, 3)
                      .map(({ key }) => processBadge(key).name)
                      .join(', ')}
                    {newBadges.length > 3 && ` 외 ${newBadges.length - 3}개`}
                  </p>
                </>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center gap-4">
          <LevelIcon level={level} isNew={isLevelUp} className="w-24 shrink-0" />
          <div className="grid min-w-0 flex-1 gap-1">
            <h2 className="text-2xl">레벨 {level}</h2>
            <p className="text-muted-foreground">{processLevelName(level)}</p>
            <XpBar xp={xp} startXp={startXp} nextXp={nextXp} hasLevelUp={isLevelUp} />
            <p className="text-sm text-muted-foreground tabular-nums">
              {nextXp ? `다음 레벨까지 ${(nextXp - xp).toLocaleString('ko-KR')}XP` : '가장 높은 레벨이에요'}
            </p>
          </div>
        </div>
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between text-muted-foreground outline-ring focus-visible:outline-3">
            XP를 얻는 방법
            <ChevronDown aria-hidden="true" className="transition-[rotate] group-open:rotate-180" />
          </summary>
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
            {[
              ['책 1쪽 읽기', 1],
              ['책 1권 완독', 50],
              ['메모 1개', 5],
              ['할 일 1개 끝내기', 5],
              ['습관 1번 체크', 5],
              ['공부 기록 (공부마다 하루 한 번)', 5],
              ['공부 1개 끝내기', 50],
            ].map(([label, value]) => (
              <div key={label} className="col-span-2 grid grid-cols-subgrid">
                <dt>{label}</dt>
                <dd className="text-right">{value}XP</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-muted-foreground">
            지금까지 {xp.toLocaleString('ko-KR')}XP를 모았어요. 기록을 지우면 XP도 줄어요.
          </p>
        </details>
      </CardContent>
    </Card>
  );
};
