import { processRequest } from '@/offline';

export const EMPLOYMENTS = [
  { value: 'FULL_TIME', label: '정규직' },
  { value: 'CONTRACT', label: '계약직' },
  { value: 'FREELANCE', label: '프리랜서' },
  { value: 'INTERN', label: '인턴' },
] as const;

/** 맡은 프로젝트. 이름과 기간은 목표의 프로젝트와 같은 것이다 */
export type CareerWork = {
  /** 목표의 프로젝트 번호 */
  id: string;
  title: string;
  startOn: string;
  /** 진행 중이면 비어 있다 */
  endOn: string | null;
  dueOn: string;
  months: number;
  role: string | null;
  summary: string | null;
  duties: string | null;
  results: string | null;
  skills: string[];
};

/** 회사에서 한 일 */
export type CareerLog = {
  id: string;
  workId: string | null;
  title: string;
  date: string;
  situation: string | null;
  solution: string | null;
  result: string | null;
  isInResume: boolean;
};

export type Career = {
  id: string;
  company: string;
  employment: (typeof EMPLOYMENTS)[number]['value'];
  role: string;
  startOn: string;
  /** 재직 중이면 비어 있다 */
  endOn: string | null;
  months: number;
  /** 진행 중인 것부터 */
  works: CareerWork[];
  /** 최근 날짜부터 */
  logs: CareerLog[];
};

export type Careers = { months: number; careers: Career[]; skills: { name: string; months: number }[] };

export const processEmploymentText = ({ employment }: Career) => EMPLOYMENTS.find(({ value }) => value === employment)!.label;

export const processMonthsText = (months: number) => {
  if (!months) return '1개월 미만';
  return [Math.floor(months / 12) && `${Math.floor(months / 12)}년`, months % 12 && `${months % 12}개월`].filter(Boolean).join(' ');
};

const processDotDate = (date: string) => date.replaceAll('-', '.');

export const processCareerPeriod = ({ startOn, endOn }: Career) =>
  `${processDotDate(startOn)} ~ ${endOn ? processDotDate(endOn) : '재직 중'}`;

export const processWorkPeriod = ({ startOn, endOn }: CareerWork) =>
  `${processDotDate(startOn)} ~ ${endOn ? processDotDate(endOn) : '진행 중'}`;

/** 재직 중인 곳이 하나면 한 일을 남길 곳으로 먼저 골라 둔다 */
export const processDefaultCareer = (careers: Career[]) => {
  const current = careers.filter(({ endOn }) => !endOn);
  return current.length === 1 ? current[0] : careers.length === 1 ? careers[0] : null;
};

/** 진행 중인 맡은 프로젝트가 하나면 먼저 골라 둔다 */
export const processDefaultWorkId = (career: Career | null) => {
  const current = career?.works.filter(({ endOn }) => !endOn) ?? [];
  return current.length === 1 ? current[0].id : null;
};

/** 업무와 성과는 한 줄에 하나씩 쓰므로, 목록 표시 없이 쓴 글은 줄마다 목록으로 바꾼다 */
export const processListMarkdown = (text: string | null) => {
  const lines = (text ?? '').split('\n').map((line) => line.replace(/^(\s*)•\s*/, '$1- '));
  if (lines.some((line) => /^\s*([-*+]|\d+[.)]|#{1,6}|>)\s|^```/.test(line))) return lines.join('\n');
  return lines
    .filter((line) => line.trim())
    .map((line) => `- ${line.trim()}`)
    .join('\n');
};

export const processCareerRequest = (method: string, path = '', body?: object) =>
  processRequest(method, `/api/careers${path}`, body);

export const processCopy = (text: string) =>
  // http 주소에서는 clipboard가 없다
  (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
    () => true,
    () => false,
  );
