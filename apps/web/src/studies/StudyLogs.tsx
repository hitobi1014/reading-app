import { useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processCancel } from '@/offline';
import type { NoticeContent } from '@/tasks/Notice';
import { processDateText } from '@/tasks/task';
import { processRangeText, processStudyRequest, type StudyDetail, type StudyLog } from './study';

type Props = {
  study: StudyDetail;
  onEdit: (log: StudyLog) => void;
  /** 기록을 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;

export const StudyLogs = ({ study: { id, unit, dayCount, logs }, onEdit, onChanged }: Props) => {
  const [isAllShown, setIsAllShown] = useState(false);

  const handleDelete = async ({ id: logId, ...log }: StudyLog) => {
    if (processCancel(logId)) return onChanged({ text: '기록을 지웠어요.' });
    const response = await processStudyRequest('DELETE', `/${id}/logs/${logId}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && response?.status !== 404) {
      return onChanged({ text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    }
    onChanged({
      text: '기록을 지웠어요.',
      onUndo: async () => {
        const undone = await processStudyRequest('POST', `/${id}/logs`, log);
        onChanged({ text: undone?.ok ? '기록을 되돌렸어요.' : '되돌리지 못했어요. 연결을 확인하고 다시 기록해 주세요.' });
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>기록</CardTitle>
        {dayCount > 0 && <span className="text-sm text-muted-foreground">{dayCount}일 공부했어요</span>}
      </CardHeader>
      <CardContent>
        {logs.length > 0 ? (
          <ul className={LIST_CLASS}>
            {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log) => (
              <li key={log.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start pr-1">
                <button
                  type="button"
                  onClick={() => onEdit(log)}
                  className="grid min-h-14 content-center gap-1 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <strong className="font-semibold">{processDateText(log.date)}</strong>
                    <span className={log.endValue === null ? 'text-sm text-muted-foreground' : 'font-semibold tabular-nums'}>
                      {processRangeText(log, unit)}
                    </span>
                  </span>
                  {log.memo && <span className="whitespace-pre-line wrap-anywhere text-muted-foreground">{log.memo}</span>}
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  aria-label={`${processDateText(log.date)} ${processRangeText(log, unit)} 기록 지우기`}
                  onClick={() => handleDelete(log)}
                >
                  <Trash2 aria-hidden="true" className="text-muted-foreground" />
                </Button>
                {log.noteUrl && (
                  <a
                    href={log.noteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="-mt-2 flex min-h-12 items-center gap-1.5 justify-self-start px-4 font-semibold text-primary"
                  >
                    <ExternalLink aria-hidden="true" className="size-4" />
                    정리 보기
                    <span className="sr-only">({processDateText(log.date)}, 새 창)</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">공부한 날과 진도, 메모가 여기에 쌓여요.</p>
        )}
        {!isAllShown && logs.length > RECENT_COUNT && (
          <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
            기록 {logs.length}개 모두 보기
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
