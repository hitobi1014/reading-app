import { Card, CardContent } from '@/components/ui/card';
import { Raccoon } from '@/Raccoon';
import { LevelIcon, processLevelName } from './LevelIcon';
import { type useLevel } from './useLevel';
import { XpBar } from './XpBar';

type Props = { level: NonNullable<ReturnType<typeof useLevel>['level']> };

export const LevelCard = ({ level: { level, seenLevel, xp, nextXp, startXp } }: Props) => (
  <Card>
    <CardContent className="gap-4">
      {level > seenLevel && (
        <div className="flex items-center gap-4 border-b pb-4">
          <Raccoon level={level} isHappy className="h-36 shrink-0" />
          <p className="text-xl font-semibold">레벨 {level}에 올랐어요!</p>
        </div>
      )}
      <div className="flex items-center gap-4">
        <LevelIcon level={level} className="w-24 shrink-0" />
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 className="text-2xl">레벨 {level}</h2>
          <p className="text-muted-foreground">{processLevelName(level)}</p>
          <XpBar xp={xp} startXp={startXp} nextXp={nextXp} />
          <p className="text-sm text-muted-foreground tabular-nums">
            {nextXp ? `다음 레벨까지 ${(nextXp - xp).toLocaleString('ko-KR')}XP` : '가장 높은 레벨이에요'}
          </p>
        </div>
      </div>
      <details className="group">
        <summary className="flex min-h-12 cursor-pointer items-center text-muted-foreground outline-ring focus-visible:outline-3">
          XP를 얻는 방법
        </summary>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          {[
            ['책 1쪽 읽기', 1],
            ['책 1권 완독', 50],
            ['메모 1개', 5],
            ['할 일 1개 끝내기', 5],
            ['습관 1번 체크', 5],
          ].map(([label, value]) => (
            <div key={label} className="col-span-2 grid grid-cols-subgrid">
              <dt>{label}</dt>
              <dd>{value}XP</dd>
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
