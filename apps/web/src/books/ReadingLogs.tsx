import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processLongDate } from '@/goals/goal';
import { processCancel } from '@/offline';
import type { NoticeContent } from '@/tasks/Notice';
import { processTimeText } from '@/tasks/task';
import { type BookDetail, POSITION_UNITS, processBookRequest, type ReadingLog } from './book';

type Props = {
  book: BookDetail;
  onEdit: (log: ReadingLog) => void;
  /** 기록을 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;

/** 12월 27일 일요일 오후 10:01 */
const processWhen = ({ date, time }: ReadingLog) => `${processLongDate(date)}${time ? ` ${processTimeText(time)}` : ''}`;

export const ReadingLogs = ({ book: { id, progressUnit, logs }, onEdit, onChanged }: Props) => {
  const [isAllShown, setIsAllShown] = useState(false);
  const unit = POSITION_UNITS[progressUnit];

  const handleDelete = async ({ id: logId, ...log }: ReadingLog) => {
    if (processCancel(logId)) return onChanged({ text: '기록을 지웠어요.' });
    const response = await processBookRequest('DELETE', `/${id}/logs/${logId}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && response?.status !== 404) {
      return onChanged({ text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    }
    onChanged({
      text: '기록을 지웠어요.',
      onUndo: async () => {
        const undone = await processBookRequest('POST', `/${id}/logs`, log);
        onChanged({ text: undone?.ok ? '기록을 되돌렸어요.' : '되돌리지 못했어요. 연결을 확인하고 다시 기록해 주세요.' });
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>독서 기록</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className={LIST_CLASS}>
          {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log) => (
            <li key={log.id} className="flex items-center pr-1">
              <button
                type="button"
                onClick={() => onEdit(log)}
                className="grid min-h-14 min-w-0 flex-1 items-center gap-x-3 px-4 py-2 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 sm:flex sm:justify-between"
              >
                <span className="text-muted-foreground">{processWhen(log)}</span>
                <span className="tabular-nums">
                  {log.startValue}~{log.endValue}
                  {unit}
                </span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-12"
                aria-label={`${processWhen(log)} ${log.startValue}~${log.endValue}${unit} 기록 지우기`}
                onClick={() => handleDelete(log)}
              >
                <Trash2 aria-hidden="true" className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
        {!isAllShown && logs.length > RECENT_COUNT && (
          <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
            기록 {logs.length}개 모두 보기
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
