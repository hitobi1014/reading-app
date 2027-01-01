import { processValueText } from '@/goals/goal';
import {
  type BodyLog,
  type BodyPurpose,
  processBodyPoints,
  processRecentChange,
  processRound,
  processWeightTrend,
} from './body';

type Verdict = { title: string; text: string; isGood: boolean };

/** 이보다 많이 지방으로 늘면 벌크업의 먹는 양을 살펴볼 때로 본다 */
const MAX_FAT_SHARE = 50;
/** 체중이 이보다 적게 변했으면 지방의 비율을 믿기 어렵다 */
const MIN_WEIGHT_CHANGE = 1;
const SAME = 0.5;

const LESS_FOOD = '먹는 양을 조금 줄여 보세요.';
const KEEP = '지금처럼 먹고 운동하면 돼요.';

const processKg = (change: number) => processValueText(Math.abs(change), 'kg');

/** 체중이 변하는 속도가 목적에 알맞은지. 아직 알 수 없으면 null */
export const processPace = (logs: BodyLog[], { pace: { days, min, max } }: BodyPurpose) => {
  const change = processWeightTrend(logs, days)?.change ?? null;
  if (change === null) return null;
  // 줄이는 목적은 더 작은 쪽이, 늘리는 목적은 더 큰 쪽이 빠른 것이다
  const [slow, fast] = max < 0 ? [max, min] : [min, max];
  // 느린 끝이 0, 빠른 끝이 1
  const position = (change - slow) / (fast - slow);
  return { change, position, status: position < 0 ? 'SLOW' : position > 1 ? 'FAST' : 'GOOD' } as const;
};

/** 최근에 늘어난 체중 중 지방의 비율(%). 체중과 체지방량을 같은 날 잰 기록끼리만 나눌 수 있다 */
export const processFatShare = (logs: BodyLog[]) => {
  const both = logs.filter(({ weight, fatMass }) => weight !== null && fatMass !== null);
  const weight = processRecentChange(processBodyPoints(both, 'weight'))?.change ?? 0;
  const fat = processRecentChange(processBodyPoints(both, 'fatMass'))?.change ?? 0;
  if (weight < MIN_WEIGHT_CHANGE) return null;
  return Math.min(100, Math.max(0, Math.round((fat / weight) * 100)));
};

export const processIsFatShareHigh = (logs: BodyLog[]) => (processFatShare(logs) ?? 0) > MAX_FAT_SHARE;

/** 최근 변화를 보고 잘 가고 있는지와 다음에 할 일을 한마디로 알려 준다. 아직 판단할 수 없으면 null */
export const processVerdict = (logs: BodyLog[], purpose: BodyPurpose): Verdict | null => {
  const muscle = processRecentChange(processBodyPoints(logs, 'muscle'));
  const fat = processRecentChange(processBodyPoints(logs, 'fatMass'));
  const pace = processPace(logs, purpose)?.status;

  if (purpose.value === 'CUT') {
    if (!fat) return null;
    if (muscle && muscle.change <= -SAME) {
      return {
        title: fat.change <= -SAME ? '지방과 함께 근육도 줄고 있어요' : '지방보다 근육이 줄고 있어요',
        text:
          pace === 'FAST'
            ? '기준보다 빨리 빠지고 있어요. 조금 더 먹어 보세요.'
            : '단백질을 챙겨 먹고 근력 운동을 이어 가 보세요.',
        isGood: false,
      };
    }
    if (fat.change > -SAME) {
      return {
        title:
          fat.change >= SAME ? `${fat.weeks}주 동안 지방이 ${processKg(fat.change)} 늘었어요` : `${fat.weeks}주째 지방이 거의 그대로예요`,
        // 체중은 빠지고 있으면 먹는 양을 더 줄이라고 하지 않는다
        text:
          pace === 'GOOD' || pace === 'FAST'
            ? '체중은 줄고 있어요. 같은 시간과 상태에서 한 번 더 재 보세요.'
            : `${muscle ? '근육은 잘 지키고 있어요. ' : ''}${LESS_FOOD}`,
        isGood: false,
      };
    }
    if (pace === 'FAST') {
      return {
        title: '지방이 빠지고 있지만 조금 빨라요',
        text: '근육이 함께 빠지지 않게 조금 더 먹어 보세요.',
        isGood: false,
      };
    }
    return {
      title: `${fat.weeks}주 동안 지방이 ${processKg(fat.change)} 빠졌어요`,
      text: muscle ? '근육도 잘 지키고 있어요. 지금처럼 이어 가 보세요.' : '골격근량도 재면 근육을 지키고 있는지 알려 드려요.',
      isGood: true,
    };
  }

  if (purpose.value === 'LEAN') {
    if (!muscle) return null;
    if (muscle.change <= -SAME) {
      return {
        title: `${muscle.weeks}주 동안 근육이 ${processKg(muscle.change)} 줄었어요`,
        text: '단백질과 먹는 양이 모자라지 않은지 살펴보세요.',
        isGood: false,
      };
    }
    if (fat && fat.change >= SAME) {
      return {
        title: muscle.change >= SAME ? '근육과 함께 지방도 늘고 있어요' : '근육은 그대로인데 지방이 늘었어요',
        text: LESS_FOOD,
        isGood: false,
      };
    }
    if (muscle.change < SAME) {
      if (pace === 'GOOD') {
        return {
          title: '알맞은 속도로 가고 있어요',
          text: '근육은 천천히 늘어서 몇 달을 두고 봐야 해요. 지금처럼 이어 가 보세요.',
          isGood: true,
        };
      }
      return {
        title: `${muscle.weeks}주째 근육이 거의 그대로예요`,
        text: pace === 'SLOW' ? '체중도 기준만큼 늘지 않았어요. 조금 더 먹어 보세요.' : '근력 운동의 무게나 횟수를 조금 올려 보세요.',
        isGood: false,
      };
    }
    return {
      title: !fat ? '근육이 늘고 있어요' : fat.change <= -SAME ? '지방은 줄고 근육은 늘고 있어요' : '지방은 그대로, 근육만 늘고 있어요',
      text: fat ? KEEP : '체지방량도 재면 지방이 함께 느는지 알려 드려요.',
      isGood: true,
    };
  }

  if (!pace) return null;
  if (processIsFatShareHigh(logs)) {
    return {
      // %와 조사 사이에서 줄이 바뀌지 않게 보이지 않는 글자로 붙인다
      title: `늘어난 체중의 ${processFatShare(logs)}%\u2060가 지방이에요`,
      text: `${pace === 'FAST' ? '기준보다 빨리 늘고 있어요. ' : ''}${LESS_FOOD}`,
      isGood: false,
    };
  }
  if (pace === 'FAST') return { title: '체중이 기준보다 빨리 늘고 있어요', text: LESS_FOOD, isGood: false };
  if (pace === 'SLOW') return { title: '체중이 기준만큼 늘지 않고 있어요', text: '조금 더 먹어 보세요.', isGood: false };
  return { title: '알맞은 속도로 체중이 늘고 있어요', text: KEEP, isGood: true };
};

/** 핵심 수치를 바꾸는 동안 함께 볼 수치가 괜찮은지 */
export const processGuard = (logs: BodyLog[], { guard, value }: BodyPurpose) => {
  const points = processBodyPoints(logs, guard);
  if (!points.length) return null;
  const recent = processRecentChange(points);
  const last = points[points.length - 1].value;
  if (!recent) return { last, text: '2주 넘게 간격을 두고 재면 변화를 알려 드려요.', isGood: null };
  const { weeks, change } = recent;
  // 벌크업은 지방도 조금 늘기 마련이라, 늘어난 체중에서 차지하는 몫으로 본다
  const isGood = value === 'BULK' ? !processIsFatShareHigh(logs) : guard === 'muscle' ? change > -SAME : change < SAME;
  const moved = Math.abs(change) < SAME ? `${weeks}주 전과 비슷해요.` : `${weeks}주 전보다 ${processKg(change)} ${change > 0 ? '늘었어요' : '줄었어요'}.`;
  return { last: processRound(last), text: isGood ? `${moved} 잘 지키고 있어요.` : moved, isGood };
};
