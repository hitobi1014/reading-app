import type { Career } from './career';
import { processResume } from './resume';

export const PURPOSES = [
  {
    value: 'DETAIL',
    label: '한 일 구체화하기',
    text: '빠진 상황, 이유, 숫자를 나에게 되물어요.',
    role: '너는 개발자의 경험을 이력서에 쓸 수 있게 끌어내는 인터뷰어야.',
    asks: [
      '아래 한 일마다 상황, 내가 고른 방법과 그 이유, 결과 가운데 빠진 것을 찾아 줘.',
      '빠진 것을 한 번에 하나씩 질문해 줘. 답하기 쉽게 예시도 함께 보여 줘.',
      '숫자를 모르면 어디에서 확인하거나 어떻게 어림할 수 있는지 알려 줘.',
      '내가 다 답하면 한 일마다 상황, 해결, 결과를 두세 문장씩 정리해 줘.',
    ],
  },
  {
    value: 'POLISH',
    label: '경력기술서 다듬기',
    text: '성과가 먼저 보이게 고쳐요.',
    role: '너는 개발자 채용을 오래 해 온 경력기술서 전문가야.',
    asks: [
      '아래 이력을 성과가 먼저 보이게 고쳐 써 줘.',
      '한 줄에 하나씩, 무엇을 어떻게 해서 어떤 결과가 났는지 드러나게 써 줘.',
      '겹치는 내용은 합치고, 뜻이 흐린 표현은 구체적인 말로 바꿔 줘.',
      '고친 곳마다 이유를 짧게 알려 줘.',
    ],
  },
  {
    value: 'POSTING',
    label: '공고에 맞추기',
    text: '공고와 맞는 이력을 찾아 앞세워요.',
    role: '너는 개발자 채용을 오래 해 온 경력기술서 전문가야.',
    asks: [
      '채용 공고의 요구마다 맞는 내 이력을 짝지어 표로 보여 줘.',
      '앞세울 이력을 순서대로 고르고 이유를 알려 줘.',
      '그 순서와 공고의 말에 맞춰 경력기술서를 다시 써 줘.',
      '부족한 부분을 솔직하게 알려 주고, 어떻게 채우거나 설명할지 제안해 줘.',
    ],
  },
  {
    value: 'LETTER',
    label: '자기소개서 쓰기',
    text: '고른 이력을 근거로 초안을 써요.',
    role: '너는 개발자의 자기소개서를 함께 쓰는 편집자야.',
    asks: [
      '아래 이력을 근거로 자기소개서 초안을 써 줘.',
      '지원 동기, 대표 경험, 일하는 방식의 순서로 나눠 줘.',
      '대표 경험은 상황, 해결, 결과가 드러나게 써 줘.',
      '어느 이력을 근거로 썼는지 문단마다 표시해 줘.',
    ],
  },
  {
    value: 'INTERVIEW',
    label: '면접 준비하기',
    text: '나올 질문과 답변의 뼈대를 만들어요.',
    role: '너는 개발자 기술 면접관이야.',
    asks: [
      '아래 이력에서 면접에 나올 질문을 10개 뽑아 줘. 기술 선택의 이유와 어려웠던 점을 꼭 물어 줘.',
      '질문마다 면접관이 무엇을 확인하려는지 알려 줘.',
      '내 이력을 근거로 답변의 뼈대를 세 줄로 써 줘.',
      '이어서 나올 만한 꼬리 질문도 하나씩 붙여 줘.',
    ],
  },
] as const;

export type Purpose = (typeof PURPOSES)[number]['value'];

/** 결과를 아직 쓰지 않은 한 일 */
export const processEmptyLogs = (careers: Career[]) => careers.flatMap(({ logs }) => logs.filter(({ result }) => !result));

type Input = {
  purpose: Purpose;
  /** 넣을 것만 남긴 경력 */
  careers: Career[];
  /** 가릴 이름을 찾을 때 쓰는 모든 경력 */
  allCareers: Career[];
  keywords: string[];
  posting: string;
  request: string;
  isHidden: boolean;
};

/** 0은 A사, 26은 AA사 */
const processAlias = (index: number): string =>
  `${index >= 26 ? processAlias(Math.floor(index / 26) - 1).slice(0, -1) : ''}${String.fromCharCode(65 + (index % 26))}사`;

export const processPrompt = ({ purpose, careers, allCareers, keywords, posting, request, isHidden }: Input) => {
  const { role, asks } = PURPOSES.find(({ value }) => value === purpose)!;
  const text = [
    `${role}\n아래 내용을 읽고 부탁을 들어줘.`,
    `[부탁할 일]\n${asks.map((ask, index) => `${index + 1}. ${ask}`).join('\n')}`,
    `[지킬 것]\n${[
      '내 이력에 없는 숫자나 경험은 지어내지 마.',
      '정보가 부족하면 짐작하지 말고 먼저 나에게 물어봐.',
      '한국어로 답해 줘.',
      ...(keywords.length ? [`강조할 것: ${keywords.join(', ')}`] : []),
      ...(request.trim() ? [request.trim()] : []),
    ]
      .map((line) => `- ${line}`)
      .join('\n')}`,
    ...(posting.trim() ? [`[채용 공고]\n${posting.trim()}`] : []),
    `[내 이력]\n${processResume(careers)}`,
  ].join('\n\n');
  if (!isHidden) return text;
  const names = [...new Set(allCareers.map(({ company }) => company))].map((name, index) => ({ name, alias: processAlias(index) }));
  // ‘새봄’보다 ‘새봄테크’를 먼저 찾고, 한 번에 바꿔서 바꾼 말이 다시 바뀌지 않게 한다
  const pattern = names
    .map(({ name }) => name)
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[\\^$.|?*+()[\]{}]/g, String.raw`\$&`))
    .join('|');
  return pattern ? text.replace(new RegExp(pattern, 'g'), (name) => names.find((item) => item.name === name)!.alias) : text;
};
