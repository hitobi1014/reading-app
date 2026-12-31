import { type Milestone, processGoalName } from '@/goals/goal';
import { processRequest } from '@/offline';
import { processAddDays, processToday, processWeekday, type Task } from '@/tasks/task';

export type Focus = {
  id: string;
  type: 'GOAL' | 'HABIT';
  title: string;
  /** 그 주에 날짜를 정해 둔 할 일. 습관이면 0 */
  taskCount: number;
  doneCount: number;
  /** 프로젝트에 연결한 습관, 습관이면 그 습관 하나 */
  habits: { id: string; title: string; target: number; count: number }[];
  /** 다음 주에도 이어서 할 수 있는지. 완료했거나 쉬거나 끝났으면 false */
  isOngoing: boolean;
};

export type WeekPlan = {
  startOn: string;
  focuses: Focus[];
  tasks: Task[];
  /** 그 주에 끝낸 할 일을 끝낸 순서로. 전에 기기에 저장해 둔 플랜에는 없을 수 있다 */
  doneTasks?: { id: string; title: string; doneAt: string }[];
  /** 그 주에 끝낸 할 일과 습관을 한 날의 수 */
  doneCount: number;
  /** 그중 집중할 목표로 이어진 수 */
  focusDoneCount: number;
  others: { title: string; count: number }[];
  good: string | null;
  change: string | null;
  isReviewed: boolean;
};

export type MonthPlan = {
  startOn: string;
  /** 한 줄 다짐 */
  resolution: string | null;
  /** count는 습관을 그 달에 한 날의 수 */
  focuses: { id: string; type: 'GOAL' | 'HABIT'; title: string; count: number }[];
  /** 달이 시작할 때와 끝날 때(이번 달이면 지금)의 진행률. 할 일이 없으면 비어 있다 */
  progresses: { id: string; title: string; from: number | null; to: number | null }[];
  weeks: { startOn: string; endOn: string; count: number }[];
  dues: { id: string; title: string; dueOn: string }[];
};

export type YearPlan = {
  startOn: string;
  resolution: string | null;
  focuses: {
    id: string;
    type: 'GOAL' | 'HABIT';
    title: string;
    dueOn: string | null;
    doneOn: string | null;
    count: number;
  }[];
  /** 무엇이든 기록한 날. 날짜 순서 */
  recordedDays: string[];
  doneGoals: { id: string; title: string; doneOn: string }[];
  /** 그해에 다 읽은 책 */
  bookCount: number;
  /** 그해에 읽기로 한 책의 수. 전에 기기에 저장해 둔 플랜에는 없을 수 있다 */
  bookTarget?: number | null;
  taskCount: number;
  habitCount: number;
};

/** 그날 남긴 기록 하나. targetId는 눌렀을 때 열 책, 공부, 습관, 경력 */
export type CalendarRecord = {
  id: string;
  type: 'READING' | 'STUDY' | 'HABIT' | 'CAREER';
  date: string;
  targetId: string;
  title: string;
  detail: string | null;
};

/** 앞뒤 달의 날까지 담은 한 달 표. goals는 진행 중인 프로젝트 */
export type CalendarPlan = {
  startOn: string;
  /** 전에 배포한 API나 기기에 저장해 둔 플랜에는 없다 */
  records?: CalendarRecord[];
  tasks: Task[];
  goals: { id: string; title: string; parent?: { title: string } | null; startOn: string; dueOn: string; milestones: Milestone[] }[];
};

export const MAX_FOCUS_COUNT = 3;

export const processMonday = (date: string) => processAddDays(date, 1 - processWeekday(date));

export const processMonthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;

export const processThisWeek = () => processMonday(processToday());

/** 집중할 목표로 얼마나 이어졌는지 한 문장으로 답한다 */
export const processSummary = ({ startOn, focuses, doneCount, focusDoneCount }: WeekPlan) => {
  const week = startOn === processThisWeek() ? '이번 주에' : '이 주에';
  if (!doneCount) return `${week} 끝낸 일이 ${week === '이번 주에' ? '아직 ' : ''}없어요`;
  if (!focuses.length) return `${week} 한 일이 ${doneCount}개예요`;
  if (!focusDoneCount) return `${week} 한 일 ${doneCount}개 중 집중 목표로 이어진 것은 없어요`;
  return `${week} 한 일 ${doneCount}개 중 ${focusDoneCount}개가 집중 목표로 이어졌어요`;
};

/** 그날이 목표일인 프로젝트와 중간 목표 */
export const processDayDues = ({ goals }: CalendarPlan, date: string) =>
  goals.flatMap(({ id, title, parent, dueOn, milestones }) => {
    const name = processGoalName({ id, title, parent });
    return [
      ...(dueOn === date ? [{ key: id, id, title: name, text: '프로젝트 목표일' }] : []),
      ...milestones
        .filter((item) => item.dueOn === date)
        .map((item) => ({ key: item.id, id, title: item.title, text: `${name}의 중간 목표` })),
    ];
  });

/** 캘린더에서 그날을 고른 채로 여는 주소 */
export const processCalendarPath = (date: string) => `/plan/calendar?month=${date.slice(0, 7)}&date=${date}`;

export const processPlanRequest = (method: string, path: string, body?: object) =>
  processRequest(method, `/api/plans/${path}`, body);
