import { useState } from 'react';
import { Pin } from 'lucide-react';
import { FoldButton } from '@/components/FoldButton';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { LoadState } from '@/tasks/LoadState';
import {
  type Dday,
  MAX_PINNED_COUNT,
  processDdayRequest,
  processDdayText,
  processIsAhead,
  processIsPast,
  processIsPinned,
  processSortDdays,
  useDdays,
} from './dday';
import { DdayDetail } from './DdayDetail';
import { DdayDialog } from './DdayDialog';

type Props = { onNotice: (text: string) => void };

/** 목표 화면의 모든 디데이. 추가하고, 홈에 고정할 것을 고른다 */
export const DdayCard = ({ onNotice }: Props) => {
  const { ddays, isFailed, processLoad } = useDdays();
  const [isAdding, setIsAdding] = useState(false);
  const [opened, setOpened] = useState<Dday | null>(null);
  const [isPastShown, setIsPastShown] = useState(false);
  const { ahead, since, past } = processSortDdays(ddays ?? []);
  const pinned = ddays?.filter(processIsPinned) ?? [];

  const handleChanged = (text: string) => {
    setIsAdding(false);
    setOpened(null);
    onNotice(text);
    void processLoad();
  };

  const handlePin = async ({ id, isPinned }: Dday) => {
    const full = `홈에는 ${MAX_PINNED_COUNT}개까지 고정할 수 있어요. 다른 핀을 먼저 빼 주세요.`;
    if (!isPinned && pinned.length >= MAX_PINNED_COUNT) return onNotice(full);
    const response = await processDdayRequest('PUT', `/${id}/pinned`, { isPinned: !isPinned });
    if (response?.ok) onNotice(isPinned ? '홈에서 뺐어요.' : '홈에 고정했어요.');
    else onNotice(response?.status === 409 ? full : '바꾸지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    void processLoad();
  };

  const processList = (items: Dday[]) => (
    <ul className={LIST_CLASS}>
      {items.map((dday) => {
        const { phrase, value, small, dayText, isSpecial } = processDdayText(dday);
        return (
          <li key={dday.id} className={`flex items-center ${isSpecial ? 'bg-accent' : ''}`}>
            <button
              type="button"
              onClick={() => setOpened(dday)}
              className="min-w-0 flex-1 px-4 py-3 text-left tabular-nums outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
            >
              <span className="block font-medium wrap-anywhere">{phrase}</span>
              <span className="flex flex-wrap items-baseline gap-x-2">
                <strong className={`text-xl ${isSpecial ? 'text-primary' : ''}`}>{value}</strong>
                <span className="text-sm text-muted-foreground">{processIsAhead(dday) ? `${small}, ${dayText}` : small}</span>
              </span>
            </button>
            {!processIsPast(dday) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`${dday.title} 홈에 고정`}
                    aria-pressed={dday.isPinned}
                    onClick={() => handlePin(dday)}
                    className={`mr-1 size-12 shrink-0 ${dday.isPinned ? 'text-primary hover:text-primary' : 'text-muted-foreground'}`}
                  >
                    <Pin aria-hidden="true" className={`size-5.5 ${dday.isPinned ? 'fill-current' : ''}`} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{dday.isPinned ? '홈에서 빼기' : '홈에 고정'}</TooltipContent>
              </Tooltip>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>디데이</CardTitle>
        {ddays && (
          <Button type="button" variant="outline" onClick={() => setIsAdding(true)}>
            디데이 추가
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <LoadState name="디데이를" isLoaded={!!ddays} isFailed={isFailed} onRetry={processLoad} />
        {ddays?.length === 0 && (
          <p className="text-muted-foreground">
            여행처럼 기다리는 날이나 운동처럼 이어 온 날을 추가해 보세요. 며칠인지 대신 세어 드려요.
          </p>
        )}
        {ahead.length + since.length > 0 && (
          <p className="text-sm text-muted-foreground">핀을 누르면 홈에 {MAX_PINNED_COUNT}개까지 보여요.</p>
        )}
        {[
          { title: '다가오는 날', items: ahead },
          { title: '이어 온 날', items: since },
        ].map(
          ({ title, items }) =>
            items.length > 0 && (
              <section key={title} className="grid min-w-0 gap-2">
                <h3 className="text-sm text-muted-foreground">{title}</h3>
                {processList(items)}
              </section>
            ),
        )}
        {past.length > 0 && (
          <>
            <FoldButton isOpen={isPastShown} onToggle={() => setIsPastShown(!isPastShown)}>
              지난 날 {past.length}개
            </FoldButton>
            {isPastShown && processList(past)}
          </>
        )}
      </CardContent>
      {isAdding && <DdayDialog pinnedCount={pinned.length} onClose={() => setIsAdding(false)} onSaved={handleChanged} />}
      {opened && (
        <DdayDetail
          dday={opened}
          pinnedCount={pinned.filter(({ id }) => id !== opened.id).length}
          onClose={() => setOpened(null)}
          onChanged={handleChanged}
        />
      )}
    </Card>
  );
};
