import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { processLongDate, processNumber, processValueText } from '@/goals/goal';
import { DatePicker } from '@/tasks/DatePicker';
import { LoadState } from '@/tasks/LoadState';
import type { NoticeContent } from '@/tasks/Notice';
import { processAddDays, processToday } from '@/tasks/task';
import { BODY_METRICS, type BodyField, type BodyLog, processBodyRequest, processFatMass } from './body';
import { BodyHelp } from './BodyHelp';

type Props = {
  /** 이날부터의 변화를 보여 준다. 없으면 처음 잰 날부터 */
  startOn?: string;
  /** 기록을 바꾸려고 한 뒤에 부른다. 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;
const EMPTY_TEXTS: Record<BodyField, string> = { weight: '', muscle: '', fatPercent: '', waist: '' };

const processTexts = (log?: BodyLog): Record<BodyField, string> =>
  log
    ? {
        weight: log.weight?.toString() ?? '',
        muscle: log.muscle?.toString() ?? '',
        fatPercent: log.fatPercent?.toString() ?? '',
        waist: log.waist?.toString() ?? '',
      }
    : EMPTY_TEXTS;

const processIsWrong = (field: BodyField, text: string) => {
  if (!text.trim()) return false;
  const value = processNumber(text);
  return value === null || value <= 0 || value > (field === 'fatPercent' ? 100 : 500);
};

export const BodyLogs = ({ startOn = '', onChanged }: Props) => {
  const [logs, setLogs] = useState<BodyLog[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [date, setDate] = useState(processToday);
  const [texts, setTexts] = useState(EMPTY_TEXTS);
  const [isTypingDate, setIsTypingDate] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isAllShown, setIsAllShown] = useState(false);
  const section = useRef<HTMLElement>(null);

  // 고른 날에 이미 잰 수치가 있으면 채워서, 다시 저장해도 다른 수치가 지워지지 않게 한다
  const processPickDate = (picked: string, from = logs) => {
    setDate(picked);
    setTexts(processTexts(from?.find((log) => log.date === picked)));
  };

  const processLoad = async (changedDate: string) => {
    const response = await processBodyRequest('GET');
    setIsFailed(!response?.ok);
    if (!response?.ok) return;
    const loaded: BodyLog[] = await response.json();
    setLogs(loaded);
    // 다른 날의 기록만 바뀌었으면 쓰던 수치를 그대로 둔다
    if (changedDate === date) processPickDate(date, loaded);
  };

  useEffect(() => {
    void processLoad(date);
  }, []);

  const saved = logs?.find((log) => log.date === date);
  const isFuture = date > processToday();
  const isWrong = BODY_METRICS.some(({ field }) => processIsWrong(field, texts[field]));
  const isEmpty = BODY_METRICS.every(({ field }) => !texts[field].trim());
  const canSave = !isWrong && !isEmpty && !isFuture && !isTypingDate && !isSending;
  const fatMass = isWrong
    ? null
    : processFatMass({ weight: processNumber(texts.weight), fatPercent: processNumber(texts.fatPercent) });

  const processSave = async (logDate: string, values: object) => {
    setIsSending(true);
    const response = await processBodyRequest('PUT', `/${logDate}`, values);
    if (response?.ok) await processLoad(logDate);
    setIsSending(false);
    onChanged({
      text: response?.ok ? '몸 기록을 저장했어요.' : '기록하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    void processSave(date, Object.fromEntries(BODY_METRICS.map(({ field }) => [field, processNumber(texts[field])])));
  };

  const handleDelete = async (log: BodyLog) => {
    const response = await processBodyRequest('DELETE', `/${log.date}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    const isDeleted = response?.ok || response?.status === 404;
    if (isDeleted) await processLoad(log.date);
    onChanged(
      isDeleted
        ? { text: '몸 기록을 지웠어요.', onUndo: () => processSave(log.date, log) }
        : { text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' },
    );
  };

  const processMessage = () => {
    if (isWrong) return '77.5처럼 0보다 큰 숫자로 써 주세요. 체지방률은 100까지 쓸 수 있어요.';
    if (isFuture) return '오늘이나 지난 날짜를 골라 주세요.';
    return '';
  };

  // 잰 적이 있는 수치마다 가장 최근 값과, 시작한 뒤로 달라진 만큼
  const summaries = [
    ...BODY_METRICS.map(({ field, label, unit }) => ({ label, unit, processRead: (log: BodyLog) => log[field] })),
    { label: '체지방량', unit: 'kg', processRead: processFatMass },
  ].flatMap(({ label, unit, processRead }) => {
    const measured = logs?.filter((log) => processRead(log) !== null) ?? [];
    if (!measured.length) return [];
    const inPeriod = measured.filter((log) => log.date >= startOn);
    const change =
      inPeriod.length > 1 ? Math.round((processRead(inPeriod[0])! - processRead(inPeriod.at(-1)!)!) * 100) / 100 : null;
    return [{ label, unit, value: processRead(measured[0])!, change }];
  });

  return (
    <section ref={section} className="grid scroll-mt-4 gap-3">
      <div className="flex items-center">
        <h2 className="text-xl">몸 기록</h2>
        <BodyHelp />
      </div>
      <LoadState name="몸 기록을" isLoaded={!!logs} isFailed={isFailed} onRetry={() => processLoad(date)} />
      {logs && (
        <>
          <form onSubmit={handleSubmit} className="grid gap-3 rounded-md border bg-card p-4">
            <DatePicker
              name="잰 날짜"
              date={date}
              text={date}
              shortcuts={[
                { label: '오늘', value: processToday() },
                { label: '어제', value: processAddDays(processToday(), -1) },
              ]}
              onChange={(picked) => picked && processPickDate(picked)}
              onTyping={setIsTypingDate}
            />
            <div className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
              {BODY_METRICS.map(({ field, label, unit }) => {
                const latest = logs.find((log) => log[field] !== null)?.[field] ?? undefined;
                return (
                  <label key={field} className="grid gap-1">
                    <span className="text-sm text-muted-foreground">
                      {label} ({unit})
                    </span>
                    <Input
                      aria-invalid={processIsWrong(field, texts[field]) || undefined}
                      placeholder={latest === undefined ? '' : `전에 ${latest}`}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={8}
                      value={texts[field]}
                      onChange={(event) => setTexts({ ...texts, [field]: event.target.value })}
                      className="tabular-nums"
                    />
                  </label>
                );
              })}
            </div>
            {fatMass !== null && (
              <p className="text-sm text-muted-foreground">체지방량은 {processValueText(fatMass, 'kg')}이에요.</p>
            )}
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {processMessage()}
            </p>
            <Button type="submit" disabled={!canSave}>
              {saved ? '바꾼 수치 저장' : '몸 기록 저장'}
            </Button>
          </form>
          {summaries.length > 0 && (
            <div className="grid gap-3 rounded-md border bg-card p-4">
              <dl className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3">
                {summaries.map(({ label, unit, value, change }) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="flex flex-wrap items-baseline gap-x-2">
                      <strong className="text-lg tabular-nums">{processValueText(value, unit)}</strong>
                      {change !== null && (
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {change === 0
                            ? '그대로예요'
                            : `${processValueText(Math.abs(change), unit === '%' ? '%p' : unit)} ${change > 0 ? '늘었어요' : '줄었어요'}`}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {summaries.some(({ change }) => change !== null) && (
                <p className="text-sm text-muted-foreground">
                  {startOn ? '프로젝트를 시작한 뒤' : '처음 잰 날부터'} 달라진 만큼이에요.
                </p>
              )}
            </div>
          )}
          {logs.length > 0 && (
            <ul className="divide-y rounded-md border bg-card">
              {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log) => (
                <li key={log.date} className="flex items-center pr-1">
                  <button
                    type="button"
                    aria-label={`${processLongDate(log.date)} 기록 고치기`}
                    className="grid min-h-14 min-w-0 flex-1 cursor-pointer content-center px-4 py-2 text-left hover:bg-accent/50"
                    onClick={() => {
                      processPickDate(log.date);
                      section.current?.scrollIntoView();
                    }}
                  >
                    <span>{processLongDate(log.date)}</span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {BODY_METRICS.filter(({ field }) => log[field] !== null)
                        .map(({ field, label, unit }) => `${label} ${processValueText(log[field]!, unit)}`)
                        .join(', ')}
                    </span>
                  </button>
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
        </>
      )}
    </section>
  );
};
