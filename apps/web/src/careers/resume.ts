import { type Career, type CareerLog, processCareerPeriod, processEmploymentText, processLines, processWorkPeriod } from './career';

const processList = (title: string, lines: string[]) =>
  lines.length ? [`**${title}**\n${lines.map((line) => `- ${line}`).join('\n')}`] : [];

/** 여러 줄로 쓴 글도 목록의 한 줄에 들어가게 잇는다 */
const processInline = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean).join(' ');

/** 상황, 해결, 결과를 쓴 것은 문제 해결로, 제목만 있는 것은 한 줄로 모은다 */
const processLogs = (logs: CareerLog[]) => {
  const details = logs.map((log) => ({
    title: log.title,
    lines: [
      log.situation && `상황: ${processInline(log.situation)}`,
      log.solution && `해결: ${processInline(log.solution)}`,
      log.result && `결과: ${processInline(log.result)}`,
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
          ...(work.summary ? [work.summary] : []),
          ...processList('주요 업무', processLines(work.duties)),
          ...processList('주요 성과', processLines(work.results)),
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
