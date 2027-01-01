import { useSyncExternalStore } from 'react';
import bodyChanges from './posts/body-changes.md?raw';
import bodyPurpose from './posts/body-purpose.md?raw';
import calendarFind from './posts/calendar-find.md?raw';
import career from './posts/career.md?raw';
import dailyQuote from './posts/daily-quote.md?raw';
import dday from './posts/dday.md?raw';
import easyFeedback from './posts/easy-feedback.md?raw';
import easierLists from './posts/easier-lists.md?raw';
import homeLayout from './posts/home-layout.md?raw';
import inbodyImage from './posts/inbody-image.md?raw';
import genreBooks from './posts/genre-books.md?raw';
import goalDaily from './posts/goal-daily.md?raw';
import initialSearch from './posts/initial-search.md?raw';
import library from './posts/library.md?raw';
import motion from './posts/motion.md?raw';
import nickname from './posts/nickname.md?raw';
import requiredFields from './posts/required-fields.md?raw';
import shelfTurn from './posts/shelf-turn.md?raw';
import shortcuts from './posts/shortcuts.md?raw';
import study from './posts/study.md?raw';
import studyDaily from './posts/study-daily.md?raw';
import studyHistory from './posts/study-history.md?raw';
import subgoals from './posts/subgoals.md?raw';
import timeline from './posts/timeline.md?raw';
import titleFocus from './posts/title-focus.md?raw';

export const UPDATE_KINDS = {
  NEW: { label: '새 기능', color: 'text-primary' },
  IMPROVEMENT: { label: '개선', color: 'text-p3' },
  FIX: { label: '버그 수정', color: 'text-p2' },
};

type Update = {
  /** 상세 주소와 의견의 반영 소식에 쓴다. 한번 배포한 뒤에는 바꾸지 않는다 */
  id: string;
  /** 배포한 날. 같은 날 두 번째부터는 2026.12.28.2처럼 뒤에 번호를 붙인다 */
  version: string;
  /** NEW와 IMPROVEMENT는 업데이트한 뒤 화면에 띄워 알리고, FIX는 목록에만 남긴다. 메뉴의 점은 NEW에만 붙는다 */
  kind: keyof typeof UPDATE_KINDS;
  title: string;
  /** 마크다운. 앱 안의 화면은 [체성분](/body)처럼 주소만 적어 연결한다 */
  content: string;
};

/** 최근 것부터. 새 소식은 posts에 글을 쓰고 맨 앞에 더한다. 맨 앞의 버전이 지금 버전이라 작은 수정도 하나씩 남긴다 */
export const UPDATES: Update[] = [
  {
    id: 'title-focus',
    version: '2027.01.01.5',
    kind: 'FIX',
    title: '할 일을 추가할 때 제목부터 쓸 수 있어요',
    content: titleFocus,
  },
  {
    id: 'shelf-turn',
    version: '2027.01.01.4',
    kind: 'IMPROVEMENT',
    title: '책장의 책이 표지로 돌면서 펼쳐져요',
    content: shelfTurn,
  },
  {
    id: 'nickname',
    version: '2027.01.01.3',
    kind: 'IMPROVEMENT',
    title: '닉네임을 마음대로 바꿀 수 있어요',
    content: nickname,
  },
  {
    id: 'motion',
    version: '2027.01.01.2',
    kind: 'IMPROVEMENT',
    title: '체크하면 책이 쌓이고, 읽은 만큼 막대가 나아가요',
    content: motion,
  },
  {
    id: 'body-purpose',
    version: '2027.01.01',
    kind: 'IMPROVEMENT',
    title: '체성분에서 지금 볼 수치가 먼저 보여요',
    content: bodyPurpose,
  },
  {
    id: 'calendar-find',
    version: '2026.12.31.4',
    kind: 'NEW',
    title: '캘린더에서 바로 쓰고, 언제인지 바로 찾아요',
    content: calendarFind,
  },
  {
    id: 'timeline',
    version: '2026.12.31.3',
    kind: 'NEW',
    title: '긴 프로젝트를 타임라인으로 펼쳐 봐요',
    content: timeline,
  },
  {
    id: 'career',
    version: '2026.12.31.2',
    kind: 'NEW',
    title: '회사에서 한 일을 남기고 이력서로 꺼내 써요',
    content: career,
  },
  {
    id: 'easy-feedback',
    version: '2026.12.31',
    kind: 'NEW',
    title: '보던 화면에서 바로 의견을 보내요',
    content: easyFeedback,
  },
  {
    id: 'home-layout',
    version: '2026.12.30.8',
    kind: 'IMPROVEMENT',
    title: '홈을 열면 할 일이 먼저 보여요',
    content: homeLayout,
  },
  {
    id: 'genre-books',
    version: '2026.12.30.7',
    kind: 'IMPROVEMENT',
    title: '장르별 책을 바로 보고, 공부할 순서를 정해요',
    content: genreBooks,
  },
  {
    id: 'goal-daily',
    version: '2026.12.30.6',
    kind: 'IMPROVEMENT',
    title: '프로젝트도 하루에 할 분량을 알려 드려요',
    content: goalDaily,
  },
  {
    id: 'initial-search',
    version: '2026.12.30.5',
    kind: 'IMPROVEMENT',
    title: '초성만 써도 찾아요',
    content: initialSearch,
  },
  {
    id: 'study-history',
    version: '2026.12.30.4',
    kind: 'NEW',
    title: '이름이 또바기로 바뀌고, 공부한 날을 돌아봐요',
    content: studyHistory,
  },
  {
    id: 'study-daily',
    version: '2026.12.30.3',
    kind: 'NEW',
    title: '홈에서 바로 공부를 기록하고 하루 분량을 봐요',
    content: studyDaily,
  },
  {
    id: 'subgoals',
    version: '2026.12.30.2',
    kind: 'NEW',
    title: '긴 프로젝트를 하위 프로젝트로 나눠요',
    content: subgoals,
  },
  {
    id: 'study',
    version: '2026.12.30',
    kind: 'NEW',
    title: '교재와 강의를 어디까지 공부했는지 남겨요',
    content: study,
  },
  {
    id: 'shortcuts',
    version: '2026.12.29.5',
    kind: 'NEW',
    title: 'PC에서 단축키로 바로 옮겨 다녀요',
    content: shortcuts,
  },
  {
    id: 'library',
    version: '2026.12.29.4',
    kind: 'NEW',
    title: '독서 목표를 정하고 책을 컬렉션으로 묶어요',
    content: library,
  },
  {
    id: 'body-changes',
    version: '2026.12.29.3',
    kind: 'IMPROVEMENT',
    title: '체성분이 얼마나 변했는지 바로 보여요',
    content: bodyChanges,
  },
  {
    id: 'daily-quote',
    version: '2026.12.29.2',
    kind: 'NEW',
    title: '홈에서 하루 한 문장을 만나요',
    content: dailyQuote,
  },
  {
    id: 'required-fields',
    version: '2026.12.29',
    kind: 'IMPROVEMENT',
    title: '빠뜨린 칸과 배지 이력을 바로 볼 수 있어요',
    content: requiredFields,
  },
  {
    id: 'dday',
    version: '2026.12.28.3',
    kind: 'NEW',
    title: '디데이로 남은 날과 이어 온 날을 세요',
    content: dday,
  },
  {
    id: 'easier-lists',
    version: '2026.12.28.2',
    kind: 'IMPROVEMENT',
    title: '할 일과 책장이 보기 편해졌어요',
    content: easierLists,
  },
  {
    id: 'inbody-image',
    version: '2026.12.28',
    kind: 'NEW',
    title: '인바디 이미지로 체성분을 채워요',
    content: inbodyImage,
  },
];

const READ_KEY = 'readUpdates';

export const processReadIds = (): string[] => JSON.parse(localStorage.getItem(READ_KEY) ?? '[]');

const processWriteIds = (ids: string[]) => {
  localStorage.setItem(READ_KEY, JSON.stringify(ids));
  // storage 이벤트는 다른 탭에만 오므로 이 탭에는 직접 알린다
  dispatchEvent(new Event('storage'));
};

export const processReadUpdate = (id: string) => {
  const ids = processReadIds();
  if (!ids.includes(id)) processWriteIds([...ids, id]);
};

/** 처음 쓰는 기기에는 이미 있던 기능을 새 소식으로 알리지 않는다 */
export const processSkipOldUpdates = () => {
  if (!localStorage.getItem(READ_KEY)) processWriteIds(UPDATES.map(({ id }) => id));
};

const processSubscribe = (onChange: () => void) => {
  addEventListener('storage', onChange);
  return () => removeEventListener('storage', onChange);
};

/** 아직 읽지 않은 새 기능 소식. 최근 것부터 */
export const useUnreadUpdates = () => {
  useSyncExternalStore(processSubscribe, () => localStorage.getItem(READ_KEY));
  const ids = processReadIds();
  return UPDATES.filter(({ id, kind }) => kind === 'NEW' && !ids.includes(id));
};
