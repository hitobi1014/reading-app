import { processValueText } from '@/goals/goal';
import { BODY_PURPOSES, type BodyLog, processWeightTrend } from './body';

type Props = {
  /** 최근 날짜부터. 프로젝트에서는 시작한 뒤의 기록만 */
  logs: BodyLog[];
  purpose?: (typeof BODY_PURPOSES)[number];
};

// 이보다 적게 변했으면 하루의 수분 차이와 구분하기 어려워 비율을 보여 주지 않는다
const MIN_WEIGHT_CHANGE = 1;

const processChangeText = (change: number, unit: string) =>
  change === 0 ? '그대로예요' : `${processValueText(Math.abs(change), unit)} ${change > 0 ? '늘었어요' : '줄었어요'}`;

/** 잰 수치로 계산해 보여 주는 값 */
export const BodySummary = ({ logs, purpose }: Props) => {
  const pace = purpose?.pace ?? { days: 7, name: '일주일' };
  const trend = processWeightTrend(logs, pace.days);
  // 체중과 체지방량을 같은 날 잰 기록에서만 지방과 나머지를 나눌 수 있다
  const parts = logs.flatMap(({ weight, fatMass }) =>
    weight === null || fatMass === null ? [] : [{ weight, fatMass, lean: Math.round((weight - fatMass) * 100) / 100 }],
  );
  const last = parts[0];
  const first = parts[parts.length - 1];
  const weightChange = last ? Math.round((last.weight - first.weight) * 100) / 100 : 0;
  // 지방이 반대로 움직였으면 0%, 체중보다 더 변했으면 100%로 보여 준다
  const fatShare = last && Math.min(100, Math.max(0, Math.round(((last.fatMass - first.fatMass) / weightChange) * 100)));

  const processPaceText = () => {
    if (!purpose || !trend || trend.change === null) return '';
    const { min, max } = purpose.pace;
    if (trend.change >= min && trend.change <= max) return '기준에 맞게 가고 있어요.';
    // 줄이는 목적은 더 작은 쪽이, 늘리는 목적은 더 큰 쪽이 빠른 것이다
    return trend.change < min === max < 0 ? purpose.fastText : purpose.slowText;
  };

  const rows = [
    trend && { label: '최근 7일 평균 체중', value: processValueText(trend.average, 'kg'), note: '' },
    trend && {
      label: `${pace.name} 체중 변화`,
      value: trend.change === null ? '아직 몰라요' : processChangeText(trend.change, '%'),
      note: trend.change === null ? '일주일 넘게 간격을 두고 재면 알려 드려요.' : processPaceText(),
    },
    last && {
      label: '제지방량',
      value: processValueText(last.lean, 'kg'),
      note: parts.length > 1 ? `처음 잰 날보다 ${processChangeText(Math.round((last.lean - first.lean) * 100) / 100, 'kg')}.` : '',
    },
    last &&
      Math.abs(weightChange) >= MIN_WEIGHT_CHANGE && {
        label: `${weightChange < 0 ? '줄어든' : '늘어난'} 체중 중 지방`,
        value: `${fatShare}%`,
        note: `체중은 ${processChangeText(weightChange, 'kg')}. 체지방량은 ${processChangeText(Math.round((last.fatMass - first.fatMass) * 100) / 100, 'kg')}.`,
      },
  ].filter((row) => !!row);
  if (!rows.length) return null;

  return (
    <div className="grid gap-3 rounded-md border bg-card p-4">
      {purpose && (
        <p className="text-sm text-muted-foreground">
          {purpose.label}의 체중 변화 기준은 {purpose.pace.text}예요.
        </p>
      )}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(({ label, value, note }) => (
          <div key={label}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
            {note && <dd className="text-sm text-muted-foreground tabular-nums">{note}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
};
