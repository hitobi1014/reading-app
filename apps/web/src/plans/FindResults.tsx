import { useEffect, useState } from 'react';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { processPlainText } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { processPattern } from '@/search/initials';
import { LoadState } from '@/tasks/LoadState';
import { processDateText, processToday } from '@/tasks/task';
import { TaskDialog } from '@/tasks/TaskDialog';
import { processFindDates } from './findDate';
import { type CalendarPlan, processCalendarPath, processDayDues, processMonthDay, processPlanRequest } from './plan';

type Item = { id: string; type: keyof typeof TYPES; title: string; detail: string | null; date: string };
type Results = { upcoming: Item[]; past: Item[] };

const TYPES = {
  TASK: '할 일',
  DONE_TASK: '끝낸 할 일',
  GOAL: '프로젝트 목표일',
  MILESTONE: '중간 목표',
  READING: '마지막으로 읽은 날',
  NOTE: '독서 메모',
  STUDY: '공부',
  HABIT: '마지막으로 한 날',
  CAREER: '한 일',
};
/** 서버가 다가오는 것과 지난 것마다 보내는 최대 수 */
const MAX_COUNT = 20;

const LINK_CLASS =
  'flex items-center gap-3 px-4 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3';

const processDistance = (date: string) => (Date.parse(date) - Date.parse(processToday())) / 86_400_000;

const processDistanceText = (date: string) => {
  const days = processDistance(date);
  if (!days) return '오늘';
  return days > 0 ? `${days}일 뒤` : `${-days}일 전`;
};

type RowProps = { date: string; title: string; text: string; words?: string[]; onPick: () => void };

const FindRow = ({ date, title, text, words = [], onPick }: RowProps) => {
  // 괄호로 묶어 나누면 찾은 말이 홀수 번째에 온다
  const parts = words.length
    ? title.split(new RegExp(`(${words.map((word) => processPattern(word.replace(/^#(?=.)/, ''))).join('|')})`, 'i'))
    : [title];
  return (
    <li>
      <Link to={processCalendarPath(date)} onClick={onPick} className={`${LINK_CLASS} min-h-15 py-2`}>
        <span className="w-22 shrink-0">
          <span className="block font-semibold">{processMonthDay(date)}</span>
          <span className="block text-sm text-muted-foreground">
            {/* 반년이 넘으면 어느 해인지 헷갈린다 */}
            {Math.abs(processDistance(date)) > 180 ? `${date.slice(0, 4)}년` : processDistanceText(date)}
          </span>
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 wrap-anywhere">
            {parts.map((part, index) =>
              index % 2 ? (
                <strong key={index} className="text-primary">
                  {part}
                </strong>
              ) : (
                part
              ),
            )}
          </span>
          <span className="block text-sm wrap-anywhere text-muted-foreground">{text}</span>
        </span>
        <ChevronRight aria-hidden="true" className="ml-auto shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
};

/** 쓴 날짜로 바로 가는 줄과 그날 정해 둔 일 */
const FindDay = ({ date, onPick }: { date: string; onPick: () => void }) => {
  const [plan, setPlan] = useState<CalendarPlan | null>(null);
  const tasks = plan?.tasks.filter((task) => task.date === date) ?? [];
  const recordCount = plan?.records?.filter((record) => record.date === date).length ?? 0;

  useEffect(() => {
    // 불러오지 못해도 그날로 갈 수는 있어서 따로 알리지 않는다
    void processPlanRequest('GET', `calendar/${date.slice(0, 7)}-01`).then(async (response) => {
      if (response?.ok) setPlan(await response.json());
    });
  }, []);

  return (
    <section>
      <Link to={processCalendarPath(date)} onClick={onPick} className={`${LINK_CLASS} min-h-18 bg-accent py-2`}>
        <CalendarDays aria-hidden="true" className="shrink-0 text-primary" />
        <span>
          <strong className="block text-lg">
            {date.slice(0, 4)}년 {processDateText(date)}
          </strong>
          <span className="block text-sm text-muted-foreground">
            {[processDistanceText(date), recordCount > 0 && `기록 ${recordCount}개`, '캘린더에서 열기'].filter(Boolean).join(', ')}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="ml-auto shrink-0 text-muted-foreground" />
      </Link>
      <ul className="divide-y border-t empty:hidden">
        {plan &&
          processDayDues(plan, date).map(({ key, title, text }) => (
            <FindRow key={key} date={date} title={title} text={text} onPick={onPick} />
          ))}
        {tasks.map(({ id, title, doneAt }) => (
          <FindRow key={id} date={date} title={title} text={TYPES[doneAt ? 'DONE_TASK' : 'TASK']} onPick={onPick} />
        ))}
      </ul>
    </section>
  );
};

type Props = { query: string; onPick: () => void };

/** 찾은 것을 언제인지와 함께 보여 준다. 누르면 캘린더가 그날로 열린다 */
export const FindResults = ({ query, onPick }: Props) => {
  const [results, setResults] = useState<(Results & { query: string }) | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const dates = processFindDates(query);
  const words = query.split(/\s+/);
  // 다른 말을 쓰는 동안에는 전에 찾은 것을 그대로 두어 화면이 깜박이지 않게 한다
  const sections = results
    ? [
        { title: '다가오는 것', items: results.upcoming },
        { title: '지난 것', items: results.past },
      ].filter(({ items }) => items.length)
    : [];

  const processLoad = async (processIsCurrent: () => boolean = () => true) => {
    const response = await fetch(`/api/search/dates?q=${encodeURIComponent(query)}`).catch(() => null);
    const loaded: Results | null = response?.ok ? await response.json() : null;
    if (!processIsCurrent()) return;
    setFailedQuery(loaded ? null : query);
    setResults(loaded && { ...loaded, query });
  };

  useEffect(() => {
    if (dates.length) return;
    let isCurrent = true;
    void processLoad(() => isCurrent);
    return () => {
      isCurrent = false;
    };
  }, [query]);

  if (dates.length) {
    return (
      <div className="divide-y">
        {dates.map((date) => (
          <FindDay key={date} date={date} onPick={onPick} />
        ))}
      </div>
    );
  }

  const isFailed = failedQuery === query;
  return (
    <>
      {(isFailed || !results) && (
        <div className="p-4">
          <LoadState name="찾은 것을" isLoaded={false} isFailed={isFailed} onRetry={processLoad} />
        </div>
      )}
      {sections.map(({ title, items }) => (
        <section key={title}>
          <h2 className="px-4 pt-3 pb-2 text-base">
            {title}{' '}
            <span className="font-normal text-muted-foreground">
              {items.length >= MAX_COUNT ? `가까운 것부터 ${MAX_COUNT}개` : `${items.length}개`}
            </span>
          </h2>
          <ul className="divide-y border-t">
            {items.map(({ id, type, title: name, detail, date }) => (
              <FindRow
                key={id}
                date={date}
                // 독서 메모와 공부는 쓴 글이 제목으로 온다
                title={type === 'NOTE' || type === 'STUDY' ? processPlainText(name) : name}
                text={[TYPES[type], detail].filter(Boolean).join(', ')}
                words={words}
                onPick={onPick}
              />
            ))}
          </ul>
        </section>
      ))}
      {results && !sections.length && (
        <div role="status" className="grid gap-2 px-4 py-5">
          <strong className="text-lg wrap-anywhere">‘{results.query}’, 날짜가 있는 것 중에는 없어요</strong>
          <p>
            더 짧은 말이나 초성으로 찾아보세요. ‘3월&nbsp;2일’, ‘다음 주 금요일’처럼 날짜를 쓰면 그날로 가요.
          </p>
          <Button type="button" className="mt-2 max-w-full" onClick={() => setIsAdding(true)}>
            <span className="truncate">‘{results.query}’ 할 일로 추가</span>
          </Button>
        </div>
      )}
      {results && (
        <Link
          to={`/search?q=${encodeURIComponent(query)}`}
          onClick={onPick}
          className={`${LINK_CLASS} min-h-13 justify-between border-t text-muted-foreground`}
        >
          날짜가 없는 것까지 모두 찾기
          <ChevronRight aria-hidden="true" className="shrink-0" />
        </Link>
      )}
      {isAdding && (
        <TaskDialog
          defaultTitle={query}
          defaultDate={processToday()}
          onClose={() => setIsAdding(false)}
          onSaved={() => {
            setIsAdding(false);
            void processLoad();
          }}
        />
      )}
    </>
  );
};
