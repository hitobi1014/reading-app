import { type GoalRef, processValueText } from '@/goals/goal';
import { processPending, processRequest } from '@/offline';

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
  /** 예정에서 정한 순서. 정하지 않았으면 null */
  sortOrder?: number | null;
  /** 겹친 곳을 한 번만 센 분량 */
  doneCount: number;
  /** 가장 멀리 한 곳 */
  position: number;
  /** 전체 분량이 없으면 null */
  percent: number | null;
  dayCount: number;
  lastLogOn: string | null;
  /** 목표일까지 끝내려면 days일마다 할 분량. 목표일이나 전체 분량이 없으면 비어 있다 */
  quota?: { amount: number; days: number } | null;
  /** 프로젝트와 같은 기준의 판단 */
  pace?: string | null;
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

/** 하루 12쪽, 3일에 1챕터 */
export const processQuotaText = ({ amount, days }: { amount: number; days: number }, unit: string | null) =>
  `${days === 1 ? '하루' : `${days}일에`} ${processValueText(amount, unit)}`;

/** 48일 동안 21일 공부했어요. 끝낸 공부에만 쓴다 */
export const processDoneText = ({ startOn, doneOn, dayCount }: Study) => {
  const days = startOn && doneOn && (Date.parse(doneOn) - Date.parse(startOn)) / 86_400_000 + 1;
  if (!dayCount) return days && `${days}일 걸렸어요`;
  return `${days ? `${days}일 동안 ` : ''}${dayCount}일 공부했어요`;
};

/** 아직 서버에 보내지 못한 공부 기록과 상태를 공부에 더한다 */
export const processPendingStudy = <T extends Study & { logs?: StudyLog[] }>(study: T): T => {
  const merged = processPending().reduce((current, { id, method, url, body, error }) => {
    if (error) return current;
    if (method === 'PATCH' && url === `/api/studies/${study.id}`) return { ...current, ...body };
    if (method !== 'POST' || url !== `/api/studies/${study.id}/logs`) return current;
    const { status, ...log } = body as Omit<StudyLog, 'id'> & { status?: Study['status'] };
    const { startValue, endValue, date } = log;
    const logs = current.logs && [{ ...log, id }, ...current.logs];
    // 목록에는 기록이 없어 가장 멀리 한 곳을 넘은 만큼만 더한다. 건너뛴 곳을 채운 것은 올린 뒤에 맞춰진다
    const doneCount = logs
      ? new Set(
          logs.flatMap((item) =>
            item.startValue === null || item.endValue === null
              ? []
              : Array.from({ length: item.endValue - item.startValue + 1 }, (_, index) => item.startValue! + index),
          ),
        ).size
      : current.doneCount + (startValue && endValue ? Math.max(0, endValue - Math.max(startValue - 1, current.position)) : 0);
    const isNewDay = logs ? !current.logs!.some((item) => item.date === date) : current.lastLogOn !== date;
    return {
      ...current,
      logs,
      status: status ?? (current.status === 'PLANNED' ? 'ACTIVE' : current.status),
      startOn: current.startOn && current.startOn < date ? current.startOn : date,
      doneOn: status === 'DONE' ? date : current.doneOn,
      doneCount,
      position: Math.max(current.position, endValue ?? 0),
      percent: current.total && Math.min(100, Math.round((doneCount / current.total) * 100)),
      dayCount: current.dayCount + (isNewDay ? 1 : 0),
      lastLogOn: current.lastLogOn && current.lastLogOn > date ? current.lastLogOn : date,
    };
  }, study);
  // 할 분량과 판단은 공부 중일 때만 맞다
  return merged.status === 'ACTIVE' ? merged : { ...merged, quota: null, pace: null };
};

/** 방금 기록한 공부가 맨 앞이고, 기록이 없으면 나중에 추가한 공부가 앞이다 */
export const processSortStudies = (studies: Study[]) =>
  studies.toReversed().sort((a, b) => (b.lastLogOn ?? '').localeCompare(a.lastLogOn ?? ''));

export const processStudyRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/studies${path}`, body);
