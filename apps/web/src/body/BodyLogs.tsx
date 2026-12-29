import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type Goal, processLongDate, processNumber, processValueText } from '@/goals/goal';
import { DatePicker } from '@/tasks/DatePicker';
import { LoadState } from '@/tasks/LoadState';
import type { NoticeContent } from '@/tasks/Notice';
import { processAddDays, processToday } from '@/tasks/task';
import { BODY_METRICS, BODY_PURPOSES, type BodyLog, processBodyRequest, processFatMass, processFatPercent } from './body';
import { BodyChanges } from './BodyChanges';
import { BodyChart } from './BodyChart';
import { BodyHelp } from './BodyHelp';
import { BodySummary } from './BodySummary';
import type { InbodyResult } from './inbody';
import { InbodyDialog } from './InbodyDialog';

type Props = {
  /** 있으면 이 프로젝트를 시작한 뒤의 그래프만, 없으면 전체 기간을 보여 준다 */
  goal?: Goal;
  /** 기록을 바꾸려고 한 뒤에 부른다. 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;
const EMPTY_TEXTS = { weight: '', muscle: '', fat: '', waist: '' };
// 체중계에 %만 나오는 사람이 매번 바꾸지 않게 기기에 저장한다
const FAT_PERCENT_KEY = 'body-fat-percent';

const processReadIsPercent = () => localStorage.getItem(FAT_PERCENT_KEY) === 'true';

const processIsWrong = (text: string, max: number) => {
  if (!text.trim()) return false;
  const value = processNumber(text);
  return value === null || value <= 0 || value > max;
};

export const BodyLogs = ({ goal, onChanged }: Props) => {
  const [logs, setLogs] = useState<BodyLog[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [date, setDate] = useState(processToday);
  const [texts, setTexts] = useState(EMPTY_TEXTS);
  const [isPercent, setIsPercent] = useState(processReadIsPercent);
  const [isTypingDate, setIsTypingDate] = useState(false);
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isAllShown, setIsAllShown] = useState(false);
  const [inbody, setInbody] = useState<InbodyResult | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [readMessage, setReadMessage] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const section = useRef<HTMLElement>(null);

  // 고른 날에 이미 잰 수치가 있으면 채워서, 다시 저장해도 다른 수치가 지워지지 않게 한다
  const processPickDate = (picked: string, from = logs) => {
    setDate(picked);
    setIsTried(false);
    const log = from?.find((item) => item.date === picked);
    // 체중이 없어 한쪽만 있는 기록은 있는 쪽으로 보여 준다
    const isLogPercent = !log || (log.fatMass === null) === (log.fatPercent === null) ? processReadIsPercent() : log.fatMass === null;
    setIsPercent(isLogPercent);
    setTexts({
      weight: log?.weight?.toString() ?? '',
      muscle: log?.muscle?.toString() ?? '',
      fat: log?.[isLogPercent ? 'fatPercent' : 'fatMass']?.toString() ?? '',
      waist: log?.waist?.toString() ?? '',
    });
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
  const weight = processNumber(texts.weight);
  const fat = processNumber(texts.fat);
  const fields = [
    { name: 'weight', field: 'weight', label: '체중', unit: 'kg', max: 500 },
    { name: 'muscle', field: 'muscle', label: '골격근량', unit: 'kg', max: 500 },
    isPercent
      ? ({ name: 'fat', field: 'fatPercent', label: '체지방률', unit: '%', max: 100 } as const)
      : ({ name: 'fat', field: 'fatMass', label: '체지방량', unit: 'kg', max: weight ?? 500 } as const),
    { name: 'waist', field: 'waist', label: '허리둘레', unit: 'cm', max: 500 },
  ] as const;
  const isWrong = fields.some(({ name, max }) => processIsWrong(texts[name], max));
  const isEmpty = fields.every(({ name }) => !texts[name].trim());
  const canSave = !isWrong && !isFuture && !isTypingDate && !isSending;
  /** 쓰지 않은 쪽의 체지방 */
  const otherFat = isWrong ? null : isPercent ? processFatMass(weight, fat) : processFatPercent(weight, fat);

  const handleFatUnit = () => {
    localStorage.setItem(FAT_PERCENT_KEY, String(!isPercent));
    setIsPercent(!isPercent);
    // 체중이 없으면 바꿔 계산할 수 없으므로, kg가 %로 잘못 저장되지 않게 비운다
    setTexts({ ...texts, fat: otherFat?.toString() ?? '' });
  };

  const processSave = async (logDate: string, values: object) => {
    setIsSending(true);
    const response = await processBodyRequest('PUT', `/${logDate}`, values);
    if (response?.ok) await processLoad(logDate);
    setIsSending(false);
    onChanged({
      text: response?.ok ? '체성분을 저장했어요.' : '기록하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    if (isEmpty) {
      setIsTried(true);
      return processFocusMissing();
    }
    void processSave(date, Object.fromEntries(fields.map(({ name, field }) => [field, processNumber(texts[name])])));
  };

  const handleImage = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    // 같은 이미지를 다시 골라도 알 수 있게 비운다
    target.value = '';
    if (!file) return;
    setIsReading(true);
    setReadMessage('');
    // 글자 인식은 용량이 커서 이미지를 골랐을 때만 받는다
    const reader = await import('./inbody').catch(() => null);
    try {
      if (!reader) throw new Error('글자 인식 코드를 받지 못했습니다');
      setInbody(await reader.processReadInbody(file));
    } catch (error) {
      console.error(error);
      setReadMessage(
        reader && error instanceof reader.UnreadableError
          ? '이미지에서 값을 찾지 못했어요. 인바디 앱에서 저장한 요약 카드나 결과지를 자르지 말고 올려 주세요. 아래에 직접 써도 돼요.'
          : '이미지를 읽지 못했어요. 연결을 확인하고 다시 올려 주세요.',
      );
    }
    setIsReading(false);
  };

  const handleDelete = async (log: BodyLog) => {
    const response = await processBodyRequest('DELETE', `/${log.date}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    const isDeleted = response?.ok || response?.status === 404;
    if (isDeleted) await processLoad(log.date);
    onChanged(
      isDeleted
        ? { text: '체성분 기록을 지웠어요.', onUndo: () => processSave(log.date, log) }
        : { text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' },
    );
  };

  const processMessage = () => {
    if (!isPercent && weight !== null && fat !== null && fat > weight) {
      return '체지방량이 체중보다 커요. %로 잰 값이면 ‘체지방률(%)로 쓰기’를 눌러 주세요.';
    }
    if (isWrong) return `77.5처럼 0보다 큰 숫자로 써 주세요.${isPercent ? ' 체지방률은 100까지 쓸 수 있어요.' : ''}`;
    if (isFuture) return '오늘이나 지난 날짜를 골라 주세요.';
    return '';
  };

  const purpose = BODY_PURPOSES.find(({ value }) => value === goal?.bodyPurpose);
  const shownLogs = (logs ?? []).filter(({ date }) => !goal || date >= goal.startOn);
  // 기간 안에 잰 수치마다 그래프 하나. 목적의 핵심 수치, 목표로 하는 수치, 함께 볼 수치 순서로 둔다
  const charts = BODY_METRICS.flatMap(({ measure, field, label, unit }) => {
    const points = shownLogs.flatMap(({ date, [field]: value }) => (value === null ? [] : [{ date, value }]));
    if (!points.length) return [];
    const isTarget = measure === goal?.measure;
    const isCore = !!purpose?.core.includes(field);
    const order = isCore ? 0 : isTarget ? 1 : purpose?.related.includes(field) ? 2 : 3;
    return [{ label, unit, target: isTarget ? goal.targetValue : null, isCore, order, points: points.reverse() }];
  }).sort((a, b) => a.order - b.order);

  return (
    <section ref={section} className="grid scroll-mt-4 gap-3">
      <div className="flex items-center">
        <h2 className="text-xl">체성분</h2>
        <BodyHelp />
      </div>
      <LoadState name="체성분을" isLoaded={!!logs} isFailed={isFailed} onRetry={() => processLoad(date)} />
      {logs && (
        <>
          <input
            ref={picker}
            type="file"
            accept="image/*"
            aria-label="인바디 이미지"
            className="hidden"
            onChange={handleImage}
          />
          <Button type="button" variant="outline" disabled={isReading} onClick={() => picker.current?.click()}>
            <ImageUp aria-hidden="true" />
            {isReading ? '이미지를 읽고 있어요' : '인바디 이미지로 채우기'}
          </Button>
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {readMessage}
          </p>
          <form
            onSubmit={handleSubmit}
            className="grid gap-3 rounded-md border bg-card p-4 in-data-[slot=card]:border-0 in-data-[slot=card]:p-0"
          >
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
              {fields.map(({ name, field, label, unit, max }) => {
                const latest = logs.find((log) => log[field] !== null)?.[field] ?? undefined;
                return (
                  <label key={name} className="grid gap-1">
                    <span className="text-sm text-muted-foreground">
                      {label} ({unit})
                    </span>
                    <Input
                      aria-invalid={processIsWrong(texts[name], max) || (isTried && isEmpty) || undefined}
                      aria-describedby="body-empty-error"
                      placeholder={latest === undefined ? '' : `전에 ${latest}`}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={8}
                      value={texts[name]}
                      onChange={(event) => setTexts({ ...texts, [name]: event.target.value })}
                      className="tabular-nums"
                    />
                  </label>
                );
              })}
            </div>
            <FieldError id="body-empty-error" text={isTried && isEmpty && '수치를 하나 이상 입력해 주세요.'} />
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p className="text-sm text-muted-foreground tabular-nums">
                {otherFat === null
                  ? `체중과 함께 쓰면 ${isPercent ? '체지방량' : '체지방률'}을 계산해요.`
                  : isPercent
                    ? `체지방량은 ${processValueText(otherFat, 'kg')}이에요.`
                    : `체지방률은 ${processValueText(otherFat, '%')}예요.`}
              </p>
              <Button type="button" variant="ghost" className="-mr-4" onClick={handleFatUnit}>
                {isPercent ? '체지방량(kg)으로 쓰기' : '체지방률(%)로 쓰기'}
              </Button>
            </div>
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {processMessage()}
            </p>
            <Button type="submit" disabled={!canSave}>
              {saved ? '바꾼 수치 저장' : '체성분 저장'}
            </Button>
          </form>
          <BodySummary logs={shownLogs} purpose={purpose} />
          {charts.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {charts.map(({ order, ...chart }) => (
                <BodyChart key={chart.label} {...chart} />
              ))}
            </div>
          )}
          {logs.length > 0 && (
            <ul className={LIST_CLASS}>
              {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log, index) => (
                <li key={log.date} className="flex items-center pr-1">
                  <button
                    type="button"
                    aria-label={`${processLongDate(log.date)} 기록 수정`}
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
                    <BodyChanges log={log} olderLogs={logs.slice(index + 1)} purpose={purpose} />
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
      {inbody && logs && (
        <InbodyDialog
          result={inbody}
          logs={logs}
          onClose={() => setInbody(null)}
          onSaved={async (count) => {
            setInbody(null);
            await processLoad(date);
            onChanged({ text: `체성분 기록 ${count}개를 저장했어요.` });
          }}
        />
      )}
    </section>
  );
};
