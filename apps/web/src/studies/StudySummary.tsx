import { Bar } from '@/components/Bar';
import { CountUp } from '@/components/CountUp';
import { PACES } from '@/goals/goal';
import { processDateText } from '@/tasks/task';
import { processDoneText, processQuotaText, type Study, STUDY_STATUSES } from './study';

type Props = { study: Study };

/** 목록에서 공부 하나의 제목과 진행 상황 */
export const StudySummary = ({ study }: Props) => {
  const { title, status, percent, doneCount, total, unit, doneOn, dayCount, lastLogOn, quota, pace } = study;

  const processDetail = () => {
    if (status === 'PLANNED') return total && `전체 ${total}${unit}`;
    // 진행률과 할 분량을 보여 주면 충분하다
    if (status === 'ACTIVE' && percent !== null) return null;
    if (status === 'DONE' && doneOn) return `${processDateText(doneOn)}에 끝냄`;
    const text = lastLogOn ? `${dayCount}일 공부, 마지막은 ${processDateText(lastLogOn)}` : '아직 기록이 없어요';
    return status === 'ACTIVE' ? text : `${STUDY_STATUSES.find(({ value }) => value === status)!.label}, ${text}`;
  };
  const detail = processDetail();

  return (
    <span className="grid min-w-0 flex-1 gap-1.5">
      <strong className="line-clamp-2 font-semibold wrap-anywhere">{title}</strong>
      {percent !== null && status !== 'PLANNED' && status !== 'DONE' && (
        <>
          <Bar percent={percent} />
          <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
            <span>
              <CountUp value={doneCount} /> / {total}
              {unit}
            </span>
            <span>
              <CountUp value={percent} />%
            </span>
          </span>
        </>
      )}
      {detail && <span className="text-sm text-muted-foreground">{detail}</span>}
      {status === 'DONE' && <span className="text-sm text-muted-foreground empty:hidden">{processDoneText(study)}</span>}
      {(quota || pace) && (
        <span className="flex justify-between gap-3 text-sm font-semibold tabular-nums">
          {quota && <span>{processQuotaText(quota, unit)}</span>}
          {pace && <span className={PACES[pace].color}>{PACES[pace].label}</span>}
        </span>
      )}
    </span>
  );
};
