import type { GoalRef } from '@/goals/goal';
import { processRequest } from '@/offline';

export type Study = {
  id: string;
  title: string;
  type: 'TEXTBOOK' | 'LECTURE' | 'ETC';
  status: 'PLANNED' | 'ACTIVE' | 'PAUSED' | 'DONE' | 'DROPPED';
  /** 챕터, 쪽, 강이거나 직접 쓴 말 */
  unit: string;
  total: number | null;
  startOn: string | null;
  dueOn: string | null;
  doneOn: string | null;
  author: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  materialUrl: string | null;
  noteUrl: string | null;
  goal: GoalRef | null;
  /** 겹친 곳을 한 번만 센 분량 */
  doneCount: number;
  /** 가장 멀리 한 곳 */
  position: number;
  /** 전체 분량이 없으면 null */
  percent: number | null;
  dayCount: number;
  lastLogOn: string | null;
};

export type StudyLog = {
  id: string;
  date: string;
  /** 끝낸 것이 없는 날은 둘 다 null */
  startValue: number | null;
  endValue: number | null;
  memo: string | null;
  noteUrl: string | null;
};

/** 기록은 최근 날짜부터 */
export type StudyDetail = Study & { logs: StudyLog[] };

export const STUDY_TYPES = [
  { value: 'TEXTBOOK', label: '교재', unit: '챕터' },
  { value: 'LECTURE', label: '강의', unit: '강' },
  { value: 'ETC', label: '기타', unit: '회' },
] as const;

export const STUDY_STATUSES = [
  { value: 'ACTIVE', label: '공부 중' },
  { value: 'PLANNED', label: '예정' },
  { value: 'DONE', label: '끝냄' },
  { value: 'PAUSED', label: '잠시 중단' },
  { value: 'DROPPED', label: '그만둠' },
] as const;

export const MAX_TOTAL = 100_000;

/** 직접 쓴 1 이상의 정수. 비었으면 null, 읽을 수 없으면 NaN */
export const processCount = (text: string) => {
  const value = text.replaceAll(',', '').trim();
  if (!value) return null;
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_TOTAL ? Number(value) : NaN;
};

/** github.com/…처럼 앞을 빼고 써도 받는다. 비었으면 null, 주소가 아니면 undefined */
export const processLink = (text: string) => {
  const value = text.trim();
  if (!value) return null;
  const url = value.includes('://') ? value : `https://${value}`;
  if (!URL.canParse(url)) return undefined;
  const { protocol, hostname } = new URL(url);
  return ['http:', 'https:'].includes(protocol) && hostname.includes('.') ? url : undefined;
};

/** 5챕터, 11~12강 */
export const processRangeText = ({ startValue, endValue }: Pick<StudyLog, 'startValue' | 'endValue'>, unit: string) => {
  if (endValue === null) return '진도 없음';
  return `${startValue === endValue ? endValue : `${startValue}~${endValue}`}${unit}`;
};

/** 방금 기록한 공부가 맨 앞이고, 기록이 없으면 나중에 추가한 공부가 앞이다 */
export const processSortStudies = (studies: Study[]) =>
  studies.toReversed().sort((a, b) => (b.lastLogOn ?? '').localeCompare(a.lastLogOn ?? ''));

export const processStudyRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/studies${path}`, body);
