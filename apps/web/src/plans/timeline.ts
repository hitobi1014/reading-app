import { type Goal, processAddMonths, processGoalTree } from '@/goals/goal';
import { processToday } from '@/tasks/task';

/** months는 한 화면의 폭, before는 처음에 몇 달 전부터 보여 줄지, step은 한 번에 옮기는 달 수. yearRoom은 연도를 쓸 자리가 나는 달 수 */
export const RANGES = [
  { value: '3m', label: '3개월', months: 3, before: 1, step: 1, yearRoom: 1 },
  { value: '1y', label: '1년', months: 12, before: 2, step: 3, yearRoom: 2 },
  { value: '3y', label: '3년', months: 36, before: 6, step: 12, yearRoom: 5 },
];

export type Range = (typeof RANGES)[number];

/** 연말에도 다음 해가 함께 보이도록 1월이 아니라 오늘을 기준으로 연다 */
export const processDefaultFrom = ({ before }: Range) => processAddMonths(`${processToday().slice(0, 7)}-01`, -before);

/** 보이는 기간에서 그날이 몇 %에 있는지. 기간 밖이면 0보다 작거나 100보다 크다 */
export const processPosition = (date: string, from: string, to: string) =>
  ((Date.parse(date) - Date.parse(from)) / (Date.parse(to) - Date.parse(from))) * 100;

/** 완료한 프로젝트는 목표일이 아니라 완료한 날까지 그린다 */
export const processEndOn = ({ status, startOn, dueOn, doneOn }: Goal) => {
  const endOn = (status === 'DONE' && doneOn) || dueOn;
  return endOn < startOn ? startOn : endOn;
};

/** 보는 기간과 겹치는 프로젝트를 시작일 순서로. 하위만 겹쳐도 상위를 함께 보여 준다 */
export const processTimeline = (goals: Goal[], from: string, to: string) => {
  const processIsInRange = (goal: Goal) => goal.startOn < to && processEndOn(goal) >= from;
  return processGoalTree(goals.filter(({ status }) => status !== 'DROPPED').sort((a, b) => a.startOn.localeCompare(b.startOn)))
    .map(({ goal, children }) => ({ goal, children: children.filter(processIsInRange) }))
    .filter(({ goal, children }) => children.length > 0 || processIsInRange(goal));
};
