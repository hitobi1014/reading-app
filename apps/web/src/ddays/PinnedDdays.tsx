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

  return (
    <>
      <ul
        aria-label="고정한 디데이"
        className={`grid divide-y overflow-hidden rounded-md border bg-card tabular-nums @3xl:divide-x @3xl:divide-y-0 ${['', '@3xl:grid-cols-2', '@3xl:grid-cols-3'][pinned.length - 1]}`}
      >
        {pinned.map((dday) => {
          const { phrase, value, small, dayText, isSpecial } = processDdayText(dday);
          return (
            <li key={dday.id} className="grid min-w-0">
              {/* 폰에서는 이름과 날수를 좌우에, 넓은 화면에서는 위아래에 둔다 */}
              <button
                type="button"
                onClick={() => setOpened(dday)}
                className={`flex min-w-0 items-center justify-between gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3 @3xl:grid @3xl:content-center @3xl:justify-start @3xl:gap-0 @3xl:px-5 @3xl:py-4 ${isSpecial ? 'bg-accent' : ''}`}
              >
                <span className="min-w-0">
                  <span className="line-clamp-2 font-medium wrap-anywhere">{phrase}</span>
                  <span className="block text-sm text-muted-foreground @3xl:hidden">{dayText}</span>
                </span>
                <span className="shrink-0 text-right @3xl:text-left">
                  <strong className={`block text-xl @3xl:text-3xl ${isSpecial ? 'text-primary' : ''}`}>{value}</strong>
                  <span className="block text-sm text-muted-foreground @3xl:hidden">{small}</span>
                  <span className="hidden text-sm text-muted-foreground @3xl:block">
                    {[small, dayText].filter(Boolean).join(', ')}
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
