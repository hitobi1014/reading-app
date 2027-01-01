import { type FormEvent, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/tasks/DatePicker';
import type { NoticeContent } from '@/tasks/Notice';
import { processAddDays, processToday } from '@/tasks/task';
import { processVibrate } from '@/vibration';
import { type GoalDetail, processGoalRequest, processLongDate, processNumber, processValueText } from './goal';

type Props = {
  goal: GoalDetail;
  /** 기록을 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;

/** 숫자로 재는 프로젝트의 값을 날마다 적는다 */
export const GoalLogs = ({ goal: { id, unit, currentValue, logs }, onChanged }: Props) => {
  const [text, setText] = useState('');
  const [date, setDate] = useState(processToday);
  const [isTypingDate, setIsTypingDate] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isAllShown, setIsAllShown] = useState(false);
  const value = processNumber(text);
  const saved = logs.find((log) => log.date === date);
  const isFuture = date > processToday();
  const isWrong = !!text.trim() && value === null;
  const isMissing = isTried && !text.trim();

  const processSave = async (logDate: string, logValue: number) => {
    const response = await processGoalRequest('PUT', `/${id}/logs/${logDate}`, { value: logValue });
    onChanged({
      text: response?.ok ? '기록을 저장했어요.' : '기록하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    });
    return response?.ok;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    if (value === null || isFuture || isTypingDate || isSending) return;
    setIsSending(true);
    if (await processSave(date, value)) {
      processVibrate('check');
      setText('');
      setIsTried(false);
      setDate(processToday());
    }
    setIsSending(false);
  };

  const handleDelete = async (log: GoalDetail['logs'][number]) => {
    const response = await processGoalRequest('DELETE', `/${id}/logs/${log.date}`);
    onChanged(
      // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
      response?.ok || response?.status === 404
        ? { text: '기록을 지웠어요.', onUndo: () => processSave(log.date, log.value) }
        : { text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' },
    );
  };

  const processValueError = () => {
    if (isMissing) return '값을 입력해 주세요.';
    return isWrong && '77.5처럼 숫자로 써 주세요.';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>기록</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-2">
          <div className="flex flex-wrap items-start gap-2">
            <div className="grid min-w-0 flex-1 gap-1 sm:max-w-40">
              <div className="relative">
                <Input
                  aria-label={unit ? `지금 값 (${unit})` : '지금 값'}
                  aria-invalid={isWrong || isMissing || undefined}
                  aria-describedby="goal-log-error"
                  placeholder={currentValue === null ? '' : processValueText(currentValue, null)}
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={15}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  className={unit ? 'pr-12 tabular-nums' : 'tabular-nums'}
                />
                {unit && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex max-w-9 items-center text-sm text-muted-foreground"
                  >
                    <span className="truncate">{unit}</span>
                  </span>
                )}
              </div>
              <FieldError id="goal-log-error" text={processValueError()} />
            </div>
            <DatePicker
              name="기록할 날짜"
              date={date}
              text={date}
              shortcuts={[
                { label: '오늘', value: processToday() },
                { label: '어제', value: processAddDays(processToday(), -1) },
              ]}
              onChange={(picked) => picked && setDate(picked)}
              onTyping={setIsTypingDate}
            />
            <Button type="submit" className="w-full sm:w-auto" disabled={isWrong || isFuture || isTypingDate || isSending}>
              {saved ? '바꾸기' : '기록'}
            </Button>
          </div>
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {isFuture && '오늘이나 지난 날짜를 골라 주세요.'}
          </p>
          {saved && (
            <p className="text-sm text-muted-foreground">
              {date === processToday() ? '오늘' : '이날'}은 이미 기록했어요({processValueText(saved.value, unit)}). 다시 쓰면
              바꿔요.
            </p>
          )}
        </form>
        {logs.length > 0 && (
          <ul className={LIST_CLASS}>
            {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log) => (
              <li key={log.date} className="flex items-center gap-3 py-1 pr-1 pl-4">
                <span className="flex-1 text-muted-foreground">{processLongDate(log.date)}</span>
                <strong className="tabular-nums">{processValueText(log.value, unit)}</strong>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  aria-label={`${processLongDate(log.date)} 기록 지우기`}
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
    </Card>
  );
};
