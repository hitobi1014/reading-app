import { Check } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { useLastSeen } from '@/components/useLastSeen';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processThisWeek } from '@/plans/plan';
import type { useLevel } from './useLevel';

const QUESTS = {
  READ_DAYS: { label: '3일 이상 독서 기록하기', unit: '일' },
  READ_PAGES: { label: '100쪽 읽기', unit: '쪽' },
  NOTE: { label: '메모 1개 남기기', unit: '개' },
};

type Props = { quests: NonNullable<ReturnType<typeof useLevel>['level']>['quests'] };

export const QuestCard = ({ quests }: Props) => {
  const week = processThisWeek();
  const doneKeys = quests.filter(({ value, target }) => value >= target).map(({ key }) => key);
  const seen = useLastSeen('seenQuests', [week, ...doneKeys].join()) ?? '';

  return (
    <Card>
      <CardHeader>
        <CardTitle>이번 주 퀘스트</CardTitle>
        <span className="text-sm text-muted-foreground">월요일에 새로 시작해요</span>
      </CardHeader>
      <CardContent>
        <ul className={LIST_CLASS}>
          {quests.map(({ key, value, target, xp }) => {
            const isDone = value >= target;
            // 이번 주에 처음 보는 완료만 움직인다
            const isNew = isDone && !(seen.startsWith(week) && seen.split(',').includes(key));
            return (
              <li key={key} className="flex items-center gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className={`grid size-6 shrink-0 place-items-center rounded-sm border ${isDone ? 'border-primary bg-primary text-primary-foreground' : 'border-input'} ${isNew ? 'fill-in' : ''}`}
                >
                  {isDone && <Check className={`size-4 ${isNew ? 'animate-in delay-200 duration-260 ease-spring fill-mode-backwards fade-in motion-safe:zoom-in-50' : ''}`} />}
                </span>
                <span className="grid min-w-0 flex-1">
                  {QUESTS[key].label}
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {isDone ? '해냈어요' : `${value} / ${target}${QUESTS[key].unit}`}
                  </span>
                </span>
                <span className={`tabular-nums ${isDone ? 'font-semibold text-primary' : 'text-muted-foreground'} ${isNew ? 'color-in' : ''}`}>+{xp}XP</span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
};
