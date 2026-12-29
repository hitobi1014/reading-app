import { HelpButton } from '@/components/HelpButton';

const TERMS = [
  { name: '골격근량', text: '팔다리처럼 움직일 때 쓰는 근육의 무게예요. 인바디 결과지에 있어요.' },
  { name: '체지방량', text: '지방의 무게예요. 체중계에 %만 나오면 칸 아래의 ‘체지방률(%)로 쓰기’를 눌러 주세요.' },
  { name: '체지방률', text: '체중에서 지방이 차지하는 비율이에요. 체중과 체지방량을 함께 쓰면 자동으로 계산해요.' },
  { name: '제지방량', text: '체중에서 지방을 뺀 무게예요. 근육과 뼈, 수분이 들어 있어요.' },
  { name: '허리둘레', text: '숨을 편하게 내쉬고, 갈비뼈 아래와 골반 위의 가운데를 줄자로 재요.' },
];

export const BodyHelp = () => (
  <HelpButton name="체성분">
    <p>잰 것만 써도 돼요. 같은 시간과 상태에서 재면 변화를 더 정확히 볼 수 있어요.</p>
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
      {TERMS.map(({ name, text }) => (
        <div key={name} className="contents">
          <dt className="font-semibold">{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
    <p className="mt-3">
      기록 아래의 화살표는 바로 전에 잰 값보다 늘었는지 줄었는지 알려 줘요. 파랑은 좋은 변화, 빨강은 아쉬운 변화예요. 체중은
      프로젝트에서 목적을 골랐을 때만 색으로 나눠요.
    </p>
    <p className="mt-3">목적별 체중 변화 기준은 일반적인 값이라 사람마다 다를 수 있어요.</p>
  </HelpButton>
);
