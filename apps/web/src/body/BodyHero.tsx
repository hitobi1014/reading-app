import { Check, CircleAlert } from 'lucide-react';
import { processValueText } from '@/goals/goal';
import { BODY_METRICS, type BodyLog, type BodyPurpose, processBodyPoints } from './body';
import { BodyChart } from './BodyChart';
import { BodyCompare } from './BodyCompare';
import { processGuard, processPace, processVerdict } from './verdict';

type Props = {
  /** 최근 날짜부터 */
  logs: BodyLog[];
  purpose: BodyPurpose;
  /** 핵심 수치를 목표로 하는 프로젝트일 때의 목표 */
  target: number | null;
  firstName: string;
};

const PACE_LABELS = [
  { status: 'SLOW', label: '느려요' },
  { status: 'GOOD', label: '알맞아요' },
  { status: 'FAST', label: '빨라요' },
];

const processMark = (isGood: boolean) => (isGood ? { Icon: Check, color: 'text-p3' } : { Icon: CircleAlert, color: 'text-p2' });

/** 목적에서 가장 먼저 볼 것: 잘 가고 있는지, 핵심 수치, 체중이 변하는 속도, 지킬 수치 */
export const BodyHero = ({ logs, purpose, target, firstName }: Props) => {
  const processLabel = (field: string) => BODY_METRICS.find((metric) => metric.field === field)!.label;
  const coreLabel = processLabel(purpose.core);
  const points = processBodyPoints(logs, purpose.core);
  const last = points[points.length - 1];
  const verdict = processVerdict(logs, purpose);
  const pace = processPace(logs, purpose);
  const guard = processGuard(logs, purpose);
  const mark = verdict && processMark(verdict.isGood);
  const guardMark = guard && guard.isGood !== null && processMark(guard.isGood);
  const isReached = !!last && target !== null && (purpose.core === 'fatMass' ? last.value <= target : last.value >= target);

  return (
    <div className="@container rounded-md border bg-card in-data-[slot=card]:-mx-4 in-data-[slot=card]:rounded-none in-data-[slot=card]:border-x-0">
      <div className="grid gap-5 px-4 py-5 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl:gap-8 @3xl:p-7">
        <div className="contents content-between gap-7 @3xl:grid">
          <div className="grid gap-2">
            {verdict && mark && (
              <p className={`flex items-center gap-1.5 font-semibold ${mark.color}`}>
                <mark.Icon aria-hidden="true" className="size-5 shrink-0" />
                {verdict.isGood ? '잘 가고 있어요' : '조정해 볼 때예요'}
              </p>
            )}
            <h3 className="text-2xl font-bold text-balance break-keep">{verdict ? verdict.title : '아직 판단하기 일러요'}</h3>
            <p className="text-balance break-keep">
              {verdict ? verdict.text : `${coreLabel}을 2주 넘게 간격을 두고 재면 잘 가고 있는지 알려 드려요.`}
            </p>
          </div>
          {last && (
            <div className="grid gap-1">
              <h4 className="text-sm font-semibold text-primary">핵심 수치 · {coreLabel}</h4>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <p className="text-5xl leading-tight font-bold tracking-tight tabular-nums">
                  {processValueText(last.value, null)}
                  <span className="ml-1 text-xl font-semibold tracking-normal">kg</span>
                </p>
                <BodyCompare points={points} unit="kg" firstName={firstName} />
              </div>
              {target !== null && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {isReached ? `목표 ${processValueText(target, 'kg')}에 도착했어요` : `목표까지 ${processValueText(Math.abs(target - last.value), 'kg')} 남았어요`}
                </p>
              )}
            </div>
          )}
          <div className="order-1 grid gap-2.5 border-t pt-5 @3xl:order-none @3xl:border-0 @3xl:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <h4 className="text-sm text-muted-foreground">{purpose.pace.name} 체중 변화</h4>
              <p className="text-lg font-bold tabular-nums">
                {!pace
                  ? '아직 몰라요'
                  : pace.change === 0
                    ? '그대로'
                    : `${processValueText(Math.abs(pace.change), '%')} ${pace.change > 0 ? '증가' : '감소'}`}
              </p>
            </div>
            {pace && (
              <div>
                <div aria-hidden="true" className="relative py-1.5">
                  <div className="grid grid-cols-3 gap-0.5">
                    {PACE_LABELS.map(({ status }) => (
                      <div key={status} className={`h-2 ${status === 'GOOD' ? 'bg-primary' : 'bg-muted'}`} />
                    ))}
                  </div>
                  {/* 가운데 칸이 알맞은 속도다. 많이 벗어나도 막대 끝에 멈춘다 */}
                  <div
                    className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-xs bg-foreground ring-2 ring-card"
                    style={{ left: `${Math.min(98, Math.max(2, ((pace.position + 1) / 3) * 100))}%` }}
                  />
                </div>
                <p className="grid grid-cols-3 gap-0.5 pt-1 text-center text-sm">
                  {PACE_LABELS.map(({ status, label }) =>
                    status === pace.status ? (
                      <strong key={status}>{label}</strong>
                    ) : (
                      <span key={status} aria-hidden="true" className="text-muted-foreground">
                        {label}
                      </span>
                    ),
                  )}
                </p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {pace
                ? `${purpose.label}에 알맞은 속도는 ${purpose.pace.text}예요.`
                : '체중을 일주일 넘게 간격을 두고 재면 알려 드려요.'}
            </p>
          </div>
        </div>
        <div className="contents content-between gap-6 @3xl:grid @3xl:border-l @3xl:pl-8">
          {last && <BodyChart label={coreLabel} unit="kg" points={points} target={target} className="h-32 @3xl:h-64" />}
          <div className="order-2 grid gap-1.5 border-t pt-5">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-primary">지킬 수치 · {processLabel(purpose.guard)}</h4>
              {guard && <p className="text-xl font-bold tabular-nums">{processValueText(guard.last, 'kg')}</p>}
            </div>
            <p className="flex gap-1.5 break-keep">
              {guardMark && <guardMark.Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${guardMark.color}`} />}
              {guard ? guard.text : `${processLabel(purpose.guard)}도 재면 함께 살펴 드려요.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
