import type { ReactNode } from 'react';
import { BookOpen, BriefcaseBusiness, Check, Clock, CornerDownRight, Flag, GraduationCap, GripVertical, Repeat, Search } from 'lucide-react';

/** 사용 방법에 넣는 작은 화면 그림의 한 줄 */
const Row = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1 rounded-sm bg-card px-1.5 py-1 whitespace-nowrap [&>svg]:size-3 [&>svg]:shrink-0">
    {children}
  </span>
);

const Box = ({ isDone = false }: { isDone?: boolean }) => (
  <span
    className={`grid size-3.5 shrink-0 place-items-center rounded-[3px] ${isDone ? 'bg-primary text-primary-foreground' : 'border border-input'}`}
  >
    {isDone && <Check className="size-2.5" strokeWidth={4} />}
  </span>
);

const Bar = ({ percent, color }: { percent: number; color: string }) => (
  <span className="block h-1.5 overflow-hidden rounded-[2px] bg-muted">
    <span className={`block h-full ${color}`} style={{ width: `${percent}%` }} />
  </span>
);

/** 0은 쉰 날, 1은 조금, 2는 많이 한 날 */
const Grass = ({ days }: { days: number[] }) => (
  <span className="flex gap-1">
    {days.map((day, index) => (
      <span key={index} className={`size-2.5 rounded-[2px] ${['bg-card', 'bg-primary/40', 'bg-primary'][day]}`} />
    ))}
  </span>
);

const SPINES = [
  { height: 44, color: '#8a3b2e' },
  { height: 52, color: '#2c6e49' },
  { height: 40, color: '#e0a83a' },
  { height: 49, color: '#3b6ea5' },
  { height: 43, color: '#7c5a9e' },
];

/** 화면마다 할 수 있는 일을 짧게 적는다 */
export const PAGE_GUIDES = {
  홈: [
    {
      picture: (
        <>
          <Row>
            <Box isDone />
            <s>빨래하기</s>
          </Row>
          <Row>
            <Box />
            장보기
            <GripVertical className="ml-auto text-muted-foreground" />
          </Row>
        </>
      ),
      title: '네모를 눌러 끝내요',
      text: '오른쪽 손잡이를 끌면 순서를 바꿀 수 있어요.',
    },
    {
      picture: (
        <>
          <Row>
            <Clock className="text-primary" />
            오후 3:00
          </Row>
          <Row>
            <Box isDone />
            전화하기
          </Row>
          <Row>
            <Box />
            비교하기
          </Row>
        </>
      ),
      title: '할 일을 눌러 자세히 적어요',
      text: '작은 일로 나누고, 시각을 정해 알림을 받아요.',
    },
    {
      picture: (
        <>
          <Row>
            <b className="text-sm leading-none">128</b> / 300쪽
          </Row>
          <Bar percent={43} color="bg-moon" />
        </>
      ),
      title: '읽은 데까지 적어요',
      text: '읽는 중인 책에서 마지막 쪽만 쓰면 돼요.',
    },
    {
      picture: (
        <>
          <Row>
            <GraduationCap className="text-primary" />
            코틀린 5챕터
          </Row>
          <Bar percent={28} color="bg-primary" />
          <span className="text-right">4일에 1챕터</span>
        </>
      ),
      title: '공부를 눌러 오늘 한 것을 적어요',
      text: '목표일이 있으면 얼마나 하면 되는지도 알려 드려요.',
    },
  ],
  플랜: [
    {
      picture: (
        <>
          <Row>
            <Flag className="text-primary" />
            이직 준비
          </Row>
          <Row>
            <Repeat className="text-primary" />주 3번 운동
          </Row>
        </>
      ),
      title: '이번 주에 집중할 목표를 골라요',
      text: '3개까지 고르고, 홈에서도 볼 수 있어요.',
    },
    {
      picture: (
        <span className="grid grid-cols-2 gap-1 text-center">
          <span className="rounded-sm bg-primary py-1.5 text-primary-foreground">주간</span>
          <span className="rounded-sm bg-card py-1.5">월간</span>
          <span className="rounded-sm bg-card py-1.5">연간</span>
          <span className="rounded-sm bg-card py-1.5">캘린더</span>
        </span>
      ),
      title: '주, 월, 연, 캘린더로 봐요',
      text: '위에서 골라요. 날짜 옆 화살표로 지난 주도 봐요.',
    },
    {
      picture: (
        <>
          <span className="mr-6">
            <Bar percent={60} color="bg-primary" />
          </span>
          <span className="ml-4">
            <Bar percent={30} color="bg-primary" />
          </span>
          <span className="ml-10">
            <Bar percent={0} color="bg-primary" />
          </span>
        </>
      ),
      title: '긴 프로젝트는 타임라인으로 봐요',
      text: '겹치는 때와 비는 때가 보여요. 진한 부분이 진행률이에요.',
    },
    {
      picture: (
        <>
          <Row>
            <Search className="text-primary" />
            병원
          </Row>
          <Row>1월 8일 병원 진료</Row>
        </>
      ),
      title: '언제인지 찾아요',
      text: '병원처럼 쓰거나, 3월 2일처럼 날짜를 쓰면 캘린더가 그날로 열려요.',
    },
    {
      picture: (
        <>
          <Row>잘된 것</Row>
          <Row>바꿀 것</Row>
        </>
      ),
      title: '한 주가 끝나면 돌아봐요',
      text: '한 일을 확인하고 다음 주 목표를 골라요.',
    },
  ],
  목표: [
    {
      picture: (
        <>
          <Row>
            <Flag className="text-primary" />
            프로젝트
          </Row>
          <Row>
            <Repeat className="text-primary" />
            습관
          </Row>
        </>
      ),
      title: '끝이 있으면 프로젝트, 없으면 습관',
      text: '이직 준비는 프로젝트, 매일 스트레칭은 습관이에요.',
    },
    {
      picture: (
        <>
          <Row>
            <Box isDone />
            이력서 쓰기
          </Row>
          <Bar percent={60} color="bg-primary" />
          <span className="text-right">60%</span>
        </>
      ),
      title: '할 일을 연결하면 진행률이 올라요',
      text: '일정보다 빠른지 늦은지도 함께 알려 드려요.',
    },
    {
      picture: (
        <>
          <Row>
            <Flag className="text-primary" />
            졸업하기
          </Row>
          <Row>
            <CornerDownRight className="text-muted-foreground" />
            3-1학기
          </Row>
          <Row>
            <CornerDownRight className="text-muted-foreground" />
            3-2학기
          </Row>
        </>
      ),
      title: '긴 프로젝트는 하위 프로젝트로 나눠요',
      text: '한 학기처럼 기간이 있으면 하위 프로젝트, 시험일처럼 날짜 하나면 중간 목표예요.',
    },
    {
      picture: (
        <>
          <Row>
            <Box isDone />
            스트레칭
          </Row>
          <Grass days={[0, 1, 2, 0, 1, 2]} />
        </>
      ),
      title: '습관은 홈에서 체크해요',
      text: '깜빡했다면 어제 것도 체크할 수 있어요.',
    },
    {
      picture: (
        <>
          <Row>
            <GraduationCap className="text-primary" />
            교재, 강의
          </Row>
          <Row>
            <Repeat className="text-primary" />
            매일 영어
          </Row>
          <Row>
            <BookOpen className="text-primary" />
            소설, 교양
          </Row>
        </>
      ),
      title: '진도를 남길 것은 공부에 적어요',
      text: '정한 양 없이 매일 반복하면 습관, 재미로 읽는 책은 서재가 좋아요.',
    },
    {
      picture: (
        <>
          <Row>
            <BriefcaseBusiness className="text-primary" />
            다닌 회사
          </Row>
          <Row>
            <CornerDownRight className="text-muted-foreground" />
            카드사 API
          </Row>
          <Row>
            <CornerDownRight className="text-muted-foreground" />
            속도 개선
          </Row>
        </>
      ),
      title: '회사 일은 경력에 이어요',
      text: '몇 달 맡은 일은 맡은 프로젝트, 하루 이틀에 끝낸 일은 한 일로 남겨요.',
    },
  ],
  서재: [
    {
      picture: (
        <>
          <Row>
            <Search className="text-muted-foreground" />책 제목
          </Row>
          <Row>검색 결과</Row>
        </>
      ),
      title: '제목으로 찾아 추가해요',
      text: '종이책, 전자책, 오디오북, 웹소설 모두 돼요.',
    },
    {
      picture: (
        <>
          <Row>
            <span>
              <b className="text-sm leading-none">128</b>쪽까지
            </span>
          </Row>
          <Row>“좋은 문장”</Row>
        </>
      ),
      title: '책을 눌러 기록과 메모를 남겨요',
      text: '남긴 메모는 홈에 다시 나와요.',
    },
    {
      picture: (
        <span className="flex items-end justify-center gap-0.5 border-b-4 border-shelf">
          {SPINES.map(({ height, color }) => (
            <span key={color} className="w-3 rounded-t-[1px]" style={{ height, background: color }} />
          ))}
        </span>
      ),
      title: '다 읽은 책은 책장에 꽂혀요',
      text: '두꺼운 책일수록 책등도 두꺼워요.',
    },
    {
      picture: (
        <>
          <Grass days={[0, 1, 2, 0, 1, 2]} />
          <Grass days={[2, 0, 1, 2, 0, 1]} />
          <Grass days={[1, 2, 0, 1, 2, 2]} />
        </>
      ),
      title: '통계에서 쌓인 기록을 봐요',
      text: '읽은 날과 장르, 별점을 한눈에 볼 수 있어요.',
    },
  ],
  프로필: [
    {
      picture: (
        <>
          <b className="text-sm leading-none">레벨 3</b>
          <Bar percent={70} color="bg-moon" />
        </>
      ),
      title: '한 만큼 레벨이 올라요',
      text: '할 일, 습관, 독서, 공부가 모두 경험치가 돼요.',
    },
    {
      picture: (
        <>
          <Row>
            <Box isDone />
            100쪽 읽기
          </Row>
          <Row>
            <Box />
            메모 남기기
          </Row>
        </>
      ),
      title: '매주 퀘스트 3개에 도전해요',
      text: '월요일마다 새로 시작하고, 배지도 모을 수 있어요.',
    },
    {
      picture: <Row>이런 기능 원해요</Row>,
      title: '의견을 보내 주세요',
      text: '불편한 점도 어느 화면에서든 의견 버튼으로 알려 주세요.',
    },
  ],
};
