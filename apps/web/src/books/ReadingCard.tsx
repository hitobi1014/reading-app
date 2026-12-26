import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processLongDate } from '@/goals/goal';
import type { NoticeContent } from '@/tasks/Notice';
import { type BookDetail, POSITION_UNITS, processBookRequest, processLimit, processPercent, type ReadingLog } from './book';
import { LogDialog } from './LogDialog';
import { LogForm } from './LogForm';
import { ProgressBar } from './ProgressBar';

type Props = {
  book: BookDetail;
  /** 기록을 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
  onFinish: () => void;
};

const RECENT_COUNT = 5;

export const ReadingCard = ({ book, onChanged, onFinish }: Props) => {
  const [isAllShown, setIsAllShown] = useState(false);
  const [editing, setEditing] = useState<ReadingLog | null>(null);
  const { id, status, position, logs } = book;
  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  const isOpen = status === 'READING' || status === 'PLANNED';

  const handleDelete = async ({ id: logId, date, startValue, endValue }: ReadingLog) => {
    const response = await processBookRequest('DELETE', `/${id}/logs/${logId}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && response?.status !== 404) {
      return onChanged({ text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    }
    onChanged({
      text: '기록을 지웠어요.',
      onUndo: async () => {
        const undone = await processBookRequest('POST', `/${id}/logs`, { date, startValue, endValue });
        onChanged({ text: undone?.ok ? '기록을 되돌렸어요.' : '되돌리지 못했어요. 연결을 확인하고 다시 기록해 주세요.' });
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>독서 기록</CardTitle>
        {position > 0 && (
          <span className="tabular-nums">
            <strong>
              {position}
              {unit}
            </strong>
            {book.progressUnit !== 'PERCENT' && limit && (
              <span className="text-muted-foreground">
                {' '}
                / {limit}
                {unit}, {processPercent(book)}%
              </span>
            )}
          </span>
        )}
      </CardHeader>
      <CardContent>
        {limit && <ProgressBar book={book} />}
        {isOpen && position === limit && (
          <div className="flex items-center justify-between gap-3">
            <p>끝까지 읽었어요.</p>
            <Button type="button" onClick={onFinish}>
              완독으로 바꾸기
            </Button>
          </div>
        )}
        {isOpen && position !== limit && <LogForm book={book} onChanged={onChanged} />}
        {!isOpen && !logs.length && <p className="text-muted-foreground">남긴 기록이 없어요.</p>}
        {status === 'DROPPED' && <p className="text-muted-foreground">상태를 ‘읽는 중’으로 바꾸면 이어서 기록할 수 있어요.</p>}
        {logs.length > 0 && (
          <ul className={LIST_CLASS}>
            {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log) => (
              <li key={log.id} className="flex items-center pr-1">
                <button
                  type="button"
                  onClick={() => setEditing(log)}
                  className="flex min-h-14 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 px-4 py-2 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <span className="text-muted-foreground">{processLongDate(log.date)}</span>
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
                  aria-label={`${processLongDate(log.date)} ${log.startValue}~${log.endValue}${unit} 기록 지우기`}
                  onClick={() => handleDelete(log)}
                >
                  <Trash2 aria-hidden="true" className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {!isAllShown && logs.length > RECENT_COUNT && (
          <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
            기록 {logs.length}개 모두 보기
          </Button>
        )}
      </CardContent>
      {editing && (
        <LogDialog
          book={book}
          log={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged({ text: '바꾼 내용을 저장했어요.' });
          }}
        />
      )}
    </Card>
  );
};
