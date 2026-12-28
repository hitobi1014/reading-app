import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { type Dday, processDdayText, processIsPinned, processSortDdays, useDdays } from './dday';
import { DdayDetail } from './DdayDetail';

type Props = { onChanged: (text: string) => void };

/** 홈에 고정한 디데이. 고정한 것이 없으면 자리를 차지하지 않는다 */
export const PinnedDdays = ({ onChanged }: Props) => {
  const { ddays, isFailed, processLoad } = useDdays();
  const [opened, setOpened] = useState<Dday | null>(null);
  const { ahead, since } = processSortDdays(ddays ?? []);
  const pinned = [...ahead, ...since].filter(processIsPinned);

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
      {/* 폰에서도 한 줄에 나란히 두어 할 일이 아래로 밀리지 않게 한다 */}
      <ul
        aria-label="고정한 디데이"
        className={`grid gap-2 @3xl:gap-4 ${['', 'grid-cols-2', 'grid-cols-3'][pinned.length - 1]}`}
      >
        {pinned.map((dday) => {
          const { phrase, value, small, dayText, isSpecial } = processDdayText(dday);
          return (
            <li key={dday.id} className="grid min-w-0">
              <button
                type="button"
                onClick={() => setOpened(dday)}
                className={`grid min-w-0 rounded-md border py-3 text-left break-keep outline-ring focus-visible:outline-3 @3xl:px-4 ${isSpecial ? 'bg-accent' : 'bg-card hover:bg-accent/50'} ${isAlone ? 'grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 @3xl:flex @3xl:items-baseline' : 'content-start px-2'}`}
              >
                <span className={`line-clamp-2 font-medium wrap-anywhere @3xl:text-base ${isAlone ? '' : 'text-sm'}`}>{phrase}</span>
                <strong
                  className={`@3xl:text-2xl @3xl:leading-8 ${isAlone ? 'row-span-2 text-xl' : 'text-[15px] leading-6 tracking-tight'} ${isSpecial ? 'text-primary' : ''}`}
                >
                  {value}
                </strong>
                <span className="text-sm text-muted-foreground">
                  {small}
                  {/* 폰에서 여러 개면 좁아서 날짜는 눌렀을 때 보여 준다 */}
                  <span className={isAlone ? '' : 'hidden @3xl:inline'}>
                    {small && ', '}
                    {dayText}
                  </span>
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
