import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { type Goal, processLongDate, processValueText } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import type { NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import { BODY_METRICS, BODY_PURPOSES, type BodyLog, processBodyPoints, processBodyRequest } from './body';
import { BodyChanges } from './BodyChanges';
import { BodyChart } from './BodyChart';
import { BodyCompare } from './BodyCompare';
import { BodyDialog } from './BodyDialog';
import { BodyHelp } from './BodyHelp';
import { BodyHero } from './BodyHero';
import { BodyMetricRow } from './BodyMetricRow';
import { BodySummary } from './BodySummary';
import type { InbodyResult } from './inbody';
import { InbodyDialog } from './InbodyDialog';

type Props = {
  /** 목적과 목표를 알려 줄 프로젝트 */
  goal?: Goal;
  /** 프로젝트를 시작하기 전의 기록까지 견준다 */
  hasAllPeriod?: boolean;
  /** 기록을 바꾸려고 한 뒤에 부른다. 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const RECENT_COUNT = 5;

export const BodyLogs = ({ goal, hasAllPeriod = false, onChanged }: Props) => {
  const [logs, setLogs] = useState<BodyLog[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isAllShown, setIsAllShown] = useState(false);
  /** 쓰거나 고치는 날짜. 창을 닫으면 null */
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [inbody, setInbody] = useState<InbodyResult | null>(null);

  const processLoad = async () => {
    const response = await processBodyRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setLogs(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const processRestore = async (log: BodyLog) => {
    const response = await processBodyRequest('PUT', `/${log.date}`, log);
    if (response?.ok) await processLoad();
    onChanged({ text: response?.ok ? '체성분을 저장했어요.' : '기록하지 못했어요. 연결을 확인하고 다시 저장해 주세요.' });
  };

  const handleDelete = async (log: BodyLog) => {
    const response = await processBodyRequest('DELETE', `/${log.date}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    const isDeleted = response?.ok || response?.status === 404;
    if (isDeleted) await processLoad();
    onChanged(
      isDeleted
        ? { text: '체성분 기록을 지웠어요.', onUndo: () => processRestore(log) }
        : { text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' },
    );
  };

  const purpose = BODY_PURPOSES.find(({ value }) => value === goal?.bodyPurpose);
  const shownLogs = (logs ?? []).filter(({ date }) => hasAllPeriod || !goal || date >= goal.startOn);
  const firstName = goal && !hasAllPeriod ? '시작' : '처음';
  // 핵심 수치, 지킬 수치, 목표로 하는 수치, 나머지 순서로 둔다
  const metrics = BODY_METRICS.map((metric) => {
    const isTarget = metric.measure === goal?.measure;
    const order = metric.field === purpose?.core ? 0 : metric.field === purpose?.guard ? 1 : isTarget ? 2 : 3;
    return { ...metric, target: isTarget ? goal!.targetValue : null, order, points: processBodyPoints(shownLogs, metric.field) };
  }).sort((a, b) => a.order - b.order);
  const measured = metrics.filter(({ points }) => points.length > 0);
  const others = measured.filter(({ order }) => order > 0);

  return (
    <section className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center">
            <h2 className="text-xl">체성분</h2>
            <BodyHelp />
          </div>
          {purpose && (
            <p className="text-sm text-muted-foreground wrap-anywhere">
              {purpose.label}
              {hasAllPeriod && ` · ${goal!.title}`}
            </p>
          )}
        </div>
        {logs && (
          <Button type="button" onClick={() => setEditingDate(processToday())}>
            <Plus aria-hidden="true" />
            체성분 기록
          </Button>
        )}
      </div>
      <LoadState name="체성분을" isLoaded={!!logs} isFailed={isFailed} onRetry={processLoad} />
      {logs && !logs.length && (
        <p className="text-muted-foreground">아직 기록이 없어요. 체중처럼 잰 것 하나만 써도 돼요. 인바디 이미지로도 채울 수 있어요.</p>
      )}
      {logs && logs.length > 0 && !shownLogs.length && (
        <p className="text-muted-foreground">프로젝트를 시작한 뒤에 잰 기록이 없어요. 한 번 재면 변화를 보여 드려요.</p>
      )}
      {logs && purpose && shownLogs.length > 0 && (
        <BodyHero logs={shownLogs} purpose={purpose} target={metrics[0].target} firstName={firstName} />
      )}
      {logs && !purpose && measured.length > 0 && (
        <>
          {hasAllPeriod && (
            <div>
              <p className="text-muted-foreground">
                프로젝트를 체성분으로 재고 목적을 고르면, 먼저 볼 수치와 알맞은 속도를 알려 드려요.
              </p>
              <Link to="/goals" className="inline-flex min-h-12 items-center font-semibold text-primary underline underline-offset-4">
                프로젝트로 가기
              </Link>
            </div>
          )}
          <BodySummary logs={shownLogs} />
          <div className="grid gap-3 sm:grid-cols-2">
            {measured.map(({ field, label, unit, target, points }) => (
              <div key={field} className="grid content-start gap-3 rounded-md border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div>
                    <h3 className="text-sm text-muted-foreground">{label}</h3>
                    <strong className="text-lg tabular-nums">{processValueText(points[points.length - 1].value, unit)}</strong>
                  </div>
                  <BodyCompare points={points} unit={unit} firstName={firstName} />
                </div>
                <BodyChart label={label} unit={unit} points={points} target={target} />
              </div>
            ))}
          </div>
        </>
      )}
      {logs && logs.length > 0 && (
        <div className="@container">
          <div className="grid items-start gap-5 @3xl:grid-cols-2">
            {purpose && others.length > 0 && (
              <div className="grid min-w-0 gap-2.5">
                <h3 className="text-lg font-semibold">함께 볼 수치</h3>
                <ul className={LIST_CLASS}>
                  {others.map(({ field, label, unit, target, points }) => (
                    <BodyMetricRow key={field} label={label} unit={unit} points={points} target={target} firstName={firstName} />
                  ))}
                </ul>
              </div>
            )}
            <div className={`grid min-w-0 gap-2.5 ${purpose && others.length > 0 ? '' : '@3xl:col-span-2'}`}>
              <h3 className="text-lg font-semibold">기록</h3>
              <ul className={LIST_CLASS}>
                {logs.slice(0, isAllShown ? undefined : RECENT_COUNT).map((log, index) => {
                  const values = metrics.filter(({ field }) => log[field] !== null);
                  const core = values.find(({ order }) => order === 0);
                  return (
                    <li key={log.date} className="flex items-center pr-1">
                      <button
                        type="button"
                        aria-label={`${processLongDate(log.date)} 기록 수정`}
                        className="grid min-h-14 min-w-0 flex-1 cursor-pointer content-center gap-0.5 px-4 py-2.5 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                        onClick={() => setEditingDate(log.date)}
                      >
                        <span className="flex flex-wrap justify-between gap-x-3">
                          <span>{processLongDate(log.date)}</span>
                          {core && (
                            <strong className="tabular-nums">
                              {core.label} {processValueText(log[core.field]!, core.unit)}
                            </strong>
                          )}
                        </span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {values
                            .filter((metric) => metric !== core)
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
                  );
                })}
              </ul>
              {logs.length > 1 && (
                <p className="text-sm break-keep text-muted-foreground">
                  0.5kg(체지방률은 0.7%p)보다 작은 차이는 잴 때마다 생길 수 있어 색으로 표시하지 않아요.
                </p>
              )}
              {!isAllShown && logs.length > RECENT_COUNT && (
                <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
                  기록 {logs.length}개 모두 보기
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {editingDate && logs && (
        <BodyDialog
          logs={logs}
          initialDate={editingDate}
          onClose={() => setEditingDate(null)}
          onSaved={async () => {
            setEditingDate(null);
            await processLoad();
            onChanged({ text: '체성분을 저장했어요.' });
          }}
          onRead={(result) => {
            setEditingDate(null);
            setInbody(result);
          }}
        />
      )}
      {inbody && logs && (
        <InbodyDialog
          result={inbody}
          logs={logs}
          onClose={() => setInbody(null)}
          onSaved={async (count) => {
            setInbody(null);
            await processLoad();
            onChanged({ text: `체성분 기록 ${count}개를 저장했어요.` });
          }}
        />
      )}
    </section>
  );
};
