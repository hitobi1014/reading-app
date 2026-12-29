import { useState } from 'react';
import { EyeOff, Quote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import { QUOTES } from './quotes';

const HIDDEN_KEY = 'quoteHiddenOn';

type Props = { onNotice: (notice: NoticeContent | null) => void };

/** 날짜마다 정해 둔 고전 문장. 누르면 오늘 하루 숨길 수 있다 */
export const TodayQuote = ({ onNotice }: Props) => {
  const [hiddenOn, setHiddenOn] = useState(() => localStorage.getItem(HIDDEN_KEY));
  const today = processToday();
  const quote = QUOTES[today.slice(5)];

  const handleHide = () => {
    localStorage.setItem(HIDDEN_KEY, today);
    setHiddenOn(today);
    onNotice({
      text: '오늘의 문장을 숨겼어요. 내일 새 문장을 보여 드릴게요.',
      onUndo: () => {
        localStorage.removeItem(HIDDEN_KEY);
        setHiddenOn(null);
        onNotice(null);
      },
    });
  };

  if (!quote || hiddenOn === today) return null;

  return (
    <section aria-label="오늘의 문장" className="@3xl:order-last @3xl:col-span-2">
      <Popover>
        <PopoverTrigger className="flex w-full gap-3 rounded-md bg-apron-pocket px-4 py-3 text-left text-white outline-ring focus-visible:outline-3 focus-visible:outline-offset-2 @3xl:px-6">
          <Quote aria-hidden="true" className="mt-1 size-5 shrink-0 fill-moon text-moon" />
          <span className="grid min-w-0 flex-1 gap-1 @3xl:flex @3xl:items-baseline @3xl:justify-between @3xl:gap-6">
            <span className="text-lg leading-7 font-semibold @3xl:text-xl">{quote.text}</span>
            <span className="text-sm text-white/80 @3xl:shrink-0">{quote.source}</span>
          </span>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" aria-label="오늘의 문장 메뉴" className="w-auto p-1">
          <Button type="button" variant="ghost" onClick={handleHide}>
            <EyeOff aria-hidden="true" />
            오늘 숨기기
          </Button>
        </PopoverContent>
      </Popover>
    </section>
  );
};
