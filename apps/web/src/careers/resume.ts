import { processCopyMarkdown } from '@/components/markdown';
import { type Career, type CareerLog, processCareerPeriod, processEmploymentText, processListMarkdown, processWorkPeriod } from './career';

const processList = (title: string, lines: string[]) =>
  lines.length ? [`**${title}**\n${lines.map((line) => `- ${line}`).join('\n')}`] : [];

const processText = (title: string, markdown: string) => (markdown ? [`**${title}**\n${processCopyMarkdown(markdown)}`] : []);

/** 여러 줄로 쓴 글은 이름 아래에 들여 써서, 그 안의 목록도 살린다 */
const processDetail = (label: string, text: string | null) => {
  if (!text) return null;
  const lines = processCopyMarkdown(text).split('\n').filter((line) => line.trim());
  return lines.length > 1 ? `${label}:\n${lines.map((line) => `  ${line}`).join('\n')}` : `${label}: ${lines[0]}`;
};

/** 상황, 해결, 결과를 쓴 것은 문제 해결로, 제목만 있는 것은 한 줄로 모은다 */
const processLogs = (logs: CareerLog[]) => {
  const details = logs.map((log) => ({
    title: log.title,
    lines: [
      processDetail('상황', log.situation),
      processDetail('해결', log.solution),
      processDetail('결과', log.result),
    ].filter((line) => typeof line === 'string'),
  }));
  return [
    ...processList('한 일', details.filter(({ lines }) => !lines.length).map(({ title }) => title)),
    ...details.flatMap(({ title, lines }) => processList(`문제 해결: ${title}`, lines)),
  ];
};

/** 경력을 노션이나 AI에 붙여 넣을 마크다운으로 바꾼다. 비어 있는 칸은 제목도 넣지 않는다 */
export const processResume = (careers: Career[]) =>
  careers
    .map((career) =>
      [
        `### ${career.company} / ${processEmploymentText(career)}\n${processCareerPeriod(career)}, ${career.role}`,
        ...career.works.flatMap((work) => [
          `#### ${work.title} (${processWorkPeriod(work)})`,
          ...(work.role ? [`역할과 규모: ${work.role}`] : []),
          ...(work.summary ? [processCopyMarkdown(work.summary)] : []),
          ...processText('주요 업무', processListMarkdown(work.duties)),
          ...processText('주요 성과', processListMarkdown(work.results)),
          ...processLogs(career.logs.filter(({ workId }) => workId === work.id)),
          ...(work.skills.length ? [`**기술**: ${work.skills.join(', ')}`] : []),
        ]),
        ...(() => {
          const rest = processLogs(career.logs.filter(({ workId }) => !career.works.some(({ id }) => id === workId)));
          return rest.length ? [...(career.works.length ? ['#### 그 밖에 한 일'] : []), ...rest] : [];
        })(),
      ].join('\n\n'),
    )
    .join('\n\n');
