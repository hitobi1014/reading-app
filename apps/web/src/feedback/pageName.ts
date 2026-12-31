import { ADD_MENUS, PAGE_MENUS } from '@/shortcuts/menus';

/** 메뉴에 없는 화면. 앞에서부터 찾는다 */
const DETAIL_NAMES: [RegExp, string][] = [
  [/^\/goals\//, '프로젝트 상세'],
  [/^\/habits\//, '습관 상세'],
  [/^\/studies\//, '공부 상세'],
  [/^\/library\/collections\//, '책 컬렉션 상세'],
  [/^\/library\//, '책 상세'],
  [/^\/updates\//, '업데이트 소식'],
  [/^\/admin$/, '관리'],
];

/** 의견과 함께 보내는 화면 이름. 주소에는 프로젝트나 책의 id가 있어 이름만 보낸다 */
export const processPageName = (pathname: string) =>
  [...PAGE_MENUS, ...ADD_MENUS].find(({ to }) => to === pathname)?.label ??
  DETAIL_NAMES.find(([pattern]) => pattern.test(pathname))?.[1];
