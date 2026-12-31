import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { processPlainText } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { processPastDayText } from '@/tasks/task';
import { processRangeText, processStudyRequest, type Study, type StudyLog } from './study';
import { StudiesHeader } from './StudiesHeader';
import { StudyNoteLink } from './StudyNoteLink';

type HistoryLog = StudyLog & { study: Pick<Study, 'id' | 'title' | 'unit'> };

const PAGE_COUNT = 30;

/** 모든 공부의 기록을 날짜끼리 묶어 최근 것부터 보여 준다 */
export const StudyHistoryPage = () => {
  const [history, setHistory] = useState<{ count: number; logs: HistoryLog[] } | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [limit, setLimit] = useState(PAGE_COUNT);

  const processLoad = async () => {
    const response = await processStudyRequest('GET', `/logs?limit=${limit}`);
    setIsFailed(!response?.ok);
    if (response?.ok) setHistory(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, [limit]);

  const days = new Map<string, HistoryLog[]>();
  for (const log of history?.logs ?? []) days.set(log.date, [...(days.get(log.date) ?? []), log]);

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-5 py-6">
      <StudiesHeader current="/studies/logs" />
      <LoadState name="공부 기록을" isLoaded={!!history} isFailed={isFailed} onRetry={processLoad} />
      {history?.count === 0 && (
        <p className="text-muted-foreground">아직 기록이 없어요. 공부를 열고 ‘공부 기록’을 누르면 날짜별로 여기에 쌓여요.</p>
      )}
      {[...days].map(([date, logs]) => (
        <Card key={date}>
          <CardHeader>
            <CardTitle>{processPastDayText(date)}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className={`${LIST_CLASS} -mb-4`}>
              {logs.map((log) => (
                <li key={log.id}>
                  <Link
                    to={`/studies/${log.study.id}`}
                    state={{ back: { to: '/studies/logs', label: '기록' } }}
                    onClick={() => scrollTo(0, 0)}
                    className="flex items-center gap-3 py-3 pr-3 pl-4 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                  >
                    <span className="grid min-w-0 flex-1 gap-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <strong className="min-w-0 font-semibold wrap-anywhere">{log.study.title}</strong>
                        <span
                          className={`shrink-0 ${log.endValue === null ? 'text-sm text-muted-foreground' : 'font-semibold tabular-nums'}`}
                        >
                          {processRangeText(log, log.study.unit)}
                        </span>
                      </span>
                      {log.memo && <span className="whitespace-pre-wrap wrap-anywhere text-muted-foreground">{processPlainText(log.memo)}</span>}
                    </span>
                    <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                  </Link>
                  {log.noteUrl && <StudyNoteLink url={log.noteUrl} of={`${log.study.title}, ${processPastDayText(date)}`} />}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
      {history && history.count > limit && (
        <Button type="button" variant="outline" onClick={() => setLimit(limit + PAGE_COUNT)}>
          이전 기록 더 보기
        </Button>
      )}
    </div>
  );
};
