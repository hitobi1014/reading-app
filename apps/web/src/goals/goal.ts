import { processRequest } from '@/offline';
import { processToday, type Task } from '@/tasks/task';

/** 다른 기록에 연결한 프로젝트. parent는 전에 기기에 저장해 둔 기록에는 없을 수 있다 */
export type GoalRef = { id: string; title: string; parent?: { title: string } | null };

export type Milestone = { id: string; title: string; dueOn: string };

export type Goal = {
  id: string;
  title: string;
  /** 하위 프로젝트일 때 상위 프로젝트 */
  parent?: { id: string; title: string; startOn: string; dueOn: string } | null;
  memo: string | null;
  status: 'ACTIVE' | 'PAUSED' | 'DONE' | 'DROPPED';
  startOn: string;
  dueOn: string;
  /** 완료한 날. 전에 기기에 저장해 둔 것에는 없을 수 있다 */
  doneOn?: string | null;
  /** 회사에서 맡은 프로젝트면 이은 경력. 전에 기기에 저장해 둔 것에는 없을 수 있다 */
  career?: { id: string; company: string } | null;
  /** TASKS는 끝낸 할 일, SUBGOALS는 하위 프로젝트의 평균, STUDIES는 연결한 공부의 평균, NUMBER는 프로젝트에 적는 숫자, 나머지는 체성분으로 진행률을 잰다 */
  measure: 'TASKS' | 'SUBGOALS' | 'STUDIES' | 'NUMBER' | 'WEIGHT' | 'MUSCLE' | 'FAT_MASS' | 'FAT_PERCENT' | 'WAIST';
  unit: string | null;
  startValue: number | null;
  targetValue: number | null;
  currentValue: number | null;
  /** 숫자로 재는 프로젝트를 목표일까지 끝내려면 days일마다 할 분량. 전에 기기에 저장해 둔 것에는 없을 수 있다 */
  quota?: { amount: number; days: number } | null;
  /** 체성분으로 잴 때 고른 목적: 다이어트, 린매스업, 벌크업 */
  bodyPurpose: 'CUT' | 'LEAN' | 'BULK' | null;
  /** 날짜 순서 */
  milestones: Milestone[];
  taskCount: number;
  doneCount: number;
  /** 연결한 공부의 수. 그만둔 것은 뺀다. 전에 기기에 저장해 둔 것에는 없을 수 있다 */
  studyCount?: number;
  doneStudyCount?: number;
  /** 진행률에 넣을 할 일, 하위 프로젝트, 공부가 없으면 비어 있다 */
  percent: number | null;
  elapsedPercent: number;
  pace: string | null;
};

export type GoalDetail = Goal & {
  /** 하위 프로젝트. 전에 기기에 저장해 둔 것에는 없을 수 있다 */
  children?: Goal[];
  tasks: Task[];
  /** 최근 날짜부터 */
  logs: { date: string; value: number }[];
};

export const GOAL_STATUSES = [
  { value: 'ACTIVE', label: '진행 중' },
  { value: 'PAUSED', label: '쉬는 중' },
  { value: 'DONE', label: '완료' },
  { value: 'DROPPED', label: '그만둠' },
] as const;

export const PACES: Record<string, { label: string; color: string }> = {
  EARLY: { label: '시작 단계', color: 'text-muted-foreground' },
  STOPPED: { label: '멈춤', color: 'text-p2' },
  ON_TRACK: { label: '순조로움', color: 'text-primary' },
  LATE: { label: '조금 늦음', color: 'text-p2' },
  VERY_LATE: { label: '많이 늦음', color: 'text-p2' },
  OVERDUE: { label: '목표일 지남', color: 'text-p2' },
};

/** 시작일이 아직 오지 않은 하위 프로젝트 */
export const processIsWaiting = ({ parent, status, startOn }: Goal) => !!parent && status === 'ACTIVE' && startOn > processToday();

/** 진행 중이면 잘 가고 있는지, 아니면 지금의 상태 */
export const processGoalLabel = (goal: Goal) => {
  const { status, pace } = goal;
  if (processIsWaiting(goal)) return { label: '시작 전', color: 'text-muted-foreground' };
  if (status !== 'ACTIVE') return { label: GOAL_STATUSES.find(({ value }) => value === status)!.label, color: 'text-muted-foreground' };
  return pace ? PACES[pace] : null;
};

export const processIsOpen = ({ status }: Goal) => status === 'ACTIVE' || status === 'PAUSED';

/** 하위 프로젝트는 어느 프로젝트의 하위인지 함께 쓴다 */
export const processGoalName = ({ title, parent }: GoalRef) => (parent ? `${parent.title} › ${title}` : title);

/** 상위의 평균에 들어가는 대로, 하위를 완료하면 100%이고 시작 전이면 0%로 보여 준다 */
export const processGoalPercent = (goal: Goal) => {
  if (goal.parent && goal.status === 'DONE') return 100;
  return processIsWaiting(goal) ? (goal.percent ?? 0) : goal.percent;
};

/** 그만둔 것을 뺀 하위 프로젝트의 수와 그중 완료한 수 */
export const processSubgoalCount = (children: Goal[]) => ({
  count: children.filter(({ status }) => status !== 'DROPPED').length,
  doneCount: children.filter(({ status }) => status === 'DONE').length,
});

/** 상위 프로젝트마다 하위를 모은다. 상위가 목록에 없는 하위는 따로 둔다 */
export const processGoalTree = (goals: Goal[]) =>
  goals
    .filter(({ parent }) => !goals.some(({ id }) => id === parent?.id))
    .map((goal) => ({ goal, children: goals.filter(({ parent }) => parent?.id === goal.id) }));

const longFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });

export const processLongDate = (date: string) => longFormat.format(new Date(date));

const MAX_VALUE = 1_000_000_000;

/** 직접 쓴 숫자를 읽는다. 1,000.5도 알아듣고, 숫자가 아니면 null */
export const processNumber = (text: string) => {
  const value = text.replaceAll(',', '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(value) || Math.abs(Number(value)) > MAX_VALUE) return null;
  return Math.round(Number(value) * 100) / 100;
};

export const processValueText = (value: number, unit: string | null) =>
  value.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + (unit ?? '');

export const processHasTarget = ({ targetValue }: Goal) => typeof targetValue === 'number';

/** 숫자로 재는 프로젝트의 지금 값과 목표 값 */
export const processNumberText = ({ currentValue, targetValue, unit }: Goal) =>
  `지금 ${processValueText(currentValue!, unit)}, 목표 ${processValueText(targetValue!, unit)}`;

/** 11월 30일의 석 달 뒤처럼 그 달에 없는 날이면 마지막 날로 한다 */
export const processAddMonths = (date: string, months: number) => {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
};

export const processGoalRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/goals${path}`, body);
