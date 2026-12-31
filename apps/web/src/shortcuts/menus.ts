type Menu = {
  to: string;
  label: string;
  /** 이름 말고도 찾을 수 있는 말 */
  keywords?: string[];
  /** 자판의 자리(event.code) */
  code?: string;
  /** 화면에 보여 줄 키 */
  keyText?: string;
};

export const ADD_MENUS: Menu[] = [
  { to: '/?add=task', label: '할 일 추가', keywords: ['투두', 'todo'], code: 'KeyN', keyText: 'N' },
  { to: '/?add=reading', label: '독서 기록', keywords: ['진행도', '쪽수'], code: 'KeyR', keyText: 'R' },
  { to: '/library/add', label: '책 추가', keywords: ['도서 등록'], code: 'KeyB', keyText: 'B' },
  { to: '/?add=study', label: '공부 기록', keywords: ['진도', '챕터', '강의'], code: 'KeyS', keyText: 'S' },
  { to: '/studies/add', label: '공부 추가', keywords: ['교재', '강의', '어학'], code: 'KeyA', keyText: 'A' },
  { to: '/career?add=log', label: '회사에서 한 일 남기기', keywords: ['경력', '이력서', '성과'] },
];

export const PAGE_MENUS: Menu[] = [
  { to: '/', label: '홈', keywords: ['오늘'], code: 'Digit1', keyText: '1' },
  { to: '/plan', label: '플랜', keywords: ['주간'], code: 'Digit2', keyText: '2' },
  { to: '/goals', label: '목표', keywords: ['프로젝트', '습관', '꾸준히', '디데이'], code: 'Digit3', keyText: '3' },
  { to: '/library', label: '서재', keywords: ['책', '독서'], code: 'Digit4', keyText: '4' },
  { to: '/me', label: '프로필', keywords: ['레벨', '퀘스트'], code: 'Digit5', keyText: '5' },
  { to: '/search', label: '검색', keywords: ['찾기'], code: 'Slash', keyText: '/' },
  { to: '/tasks', label: '할 일 모아 보기', keywords: ['나중에 할 일', '보관함', '완료한 할 일', '태그'] },
  { to: '/plan/month', label: '월간 플랜' },
  { to: '/plan/year', label: '연간 플랜' },
  { to: '/plan/calendar', label: '캘린더', keywords: ['달력', '일정'] },
  { to: '/plan/find', label: '플랜에서 찾기', keywords: ['언제', '날짜', '검색'] },
  { to: '/plan/timeline', label: '타임라인', keywords: ['간트', '일정', '프로젝트 기간'] },
  { to: '/studies', label: '공부 목록', keywords: ['교재', '강의', '어학', '진도'] },
  { to: '/studies/logs', label: '공부한 기록', keywords: ['공부 이력', '날짜별', '정리'] },
  { to: '/career', label: '경력', keywords: ['이력서', '회사', '맡은 프로젝트', '기술'] },
  { to: '/career/prompt', label: 'AI 프롬프트', keywords: ['경력기술서', '자기소개서', '면접', '공고'] },
  { to: '/body', label: '체성분', keywords: ['체중', '몸무게', '인바디'] },
  { to: '/library/collections', label: '책 컬렉션' },
  { to: '/library/stats', label: '독서 통계', keywords: ['잔디', '장르', '별점'] },
  { to: '/badges', label: '배지' },
  { to: '/settings', label: '설정', keywords: ['테마', '다크', '알림', '로그아웃', '계정'] },
  { to: '/updates', label: '업데이트 소식', keywords: ['버전'] },
  { to: '/feedback', label: '의견 보내기', keywords: ['문의', '버그'] },
];
