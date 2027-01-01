import { useState } from 'react';
import { useLastSeen } from '@/components/useLastSeen';
import { Card, CardContent } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { processToday } from '@/tasks/task';
import { type Dday, processDdayText, processIsPinned, processSortDdays, useDdays } from './dday';
import { DdayDetail } from './DdayDetail';

type Props = { onChanged: (text: string) => void };

/** 홈에 고정한 디데이. 고정한 것이 없으면 자리를 차지하지 않는다 */
export const PinnedDdays = ({ onChanged }: Props) => {
  const { ddays, isFailed, processLoad } = useDdays();
  const [opened, setOpened] = useState<Dday | null>(null);
  const { ahead, since } = processSortDdays(ddays ?? []);
  const pinned = [...ahead, ...since].filter(processIsPinned);

  const today = processToday();
  const isSpecialDay = pinned.some((dday) => processDdayText(dday).isSpecial);
  // 디데이 당일에 처음 열 때만 한 번 움직인다
  const isFirst = useLastSeen('seenDday', isSpecialDay ? today : null) !== today;

  if (isFailed && !ddays) {
    return (
      <Card>
        <CardContent>
          <LoadState name="디데이를" isLoaded={false} isFailed onRetry={processLoad} />
        </CardContent>
      </Card>
    );
  }
  if (!pinned.length) return null;
  const isAlone = pinned.length === 1;

  return (
    <>
      {/* 할 일이 아래로 밀리지 않게 한 줄에 나란히 두고, 3열일 때는 오른쪽 좁은 열에 세로로 놓는다 */}
      <ul
        aria-label="고정한 디데이"
        className={`grid divide-x rounded-md border bg-card @min-[68rem]:grid-cols-1 @min-[68rem]:divide-x-0 @min-[68rem]:divide-y ${['', 'grid-cols-2', 'grid-cols-3'][pinned.length - 1]}`}
      >
        {pinned.map((dday) => {
          const { phrase, value, small, isSpecial } = processDdayText(dday);
          return (
            <li key={dday.id} className="grid min-w-0">
              <button
                type="button"
                onClick={() => setOpened(dday)}
                className={`flex min-w-0 py-2 text-left break-keep outline-ring hover:bg-accent/50 focus-visible:outline-3 @min-[68rem]:flex-row @min-[68rem]:items-center @min-[68rem]:justify-between @min-[68rem]:gap-3 @min-[68rem]:px-4 ${isSpecial ? 'bg-accent' : ''} ${isAlone ? 'min-h-12 items-center justify-between gap-3 px-4' : 'min-h-15 flex-col justify-center px-2 @3xl:px-4'}`}
              >
                <span
                  className={`line-clamp-1 min-w-0 break-all @min-[68rem]:line-clamp-2 @min-[68rem]:text-base @min-[68rem]:text-foreground ${isAlone ? '' : 'text-sm text-muted-foreground'}`}
                >
                  {phrase}
                </span>
                <span className="shrink-0 @min-[68rem]:grid @min-[68rem]:text-right">
                  <strong
                    className={`inline-block @min-[68rem]:text-base ${isAlone ? '' : 'text-[15px] tracking-tight'} ${isSpecial ? 'text-primary' : ''} ${isSpecial && isFirst ? 'pop' : ''}`}
                  >
                    {value}
                  </strong>
                  {/* 좁으면 이름과 숫자만 보이고, 나머지는 눌렀을 때 보여 준다 */}
                  <span className="hidden text-sm text-muted-foreground @min-[68rem]:inline">{small}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {opened && (
        <DdayDetail
          dday={opened}
          pinnedCount={pinned.filter(({ id }) => id !== opened.id).length}
          onClose={() => setOpened(null)}
          onChanged={(text) => {
            setOpened(null);
            onChanged(text);
            void processLoad();
          }}
        />
      )}
    </>
  );
};
