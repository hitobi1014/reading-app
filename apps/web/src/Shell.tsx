import { type ReactNode, useRef, useState } from 'react';
import {
  BookOpen,
  Flag,
  House,
  LayoutGrid,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { processCrossFade } from '@/components/motion';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Me } from './App';
import { QuickFeedback } from './feedback/QuickFeedback';
import { useShortcuts } from './shortcuts/useShortcuts';
import { NewDot } from './updates/NewDot';
import { useUnreadUpdates } from './updates/updates';

const TABS = [
  { to: '/', label: '홈', Icon: House },
  { to: '/plan', label: '플랜', Icon: LayoutGrid },
  { to: '/goals', label: '목표', Icon: Flag },
  { to: '/library', label: '서재', Icon: BookOpen },
  { to: '/me', label: '프로필', Icon: UserRound },
];

const FOLDED_KEY = 'isMenuFolded';

/** PC의 메뉴 한 줄. 폰의 하단 탭에는 md:가 없는 것만 적용된다 */
const processItemClass = (isFolded: boolean) =>
  `min-h-13 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold text-muted-foreground aria-[current=page]:text-primary md:flex md:shrink-0 md:hover:bg-accent md:aria-[current=page]:bg-accent ${isFolded ? 'md:min-h-15' : 'md:min-h-12 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base'}`;

type Props = { me: Me; children: ReactNode };

export const Shell = ({ me, children }: Props) => {
  const tabs = [
    // 폰의 하단 탭에는 자리가 없어 검색은 홈, 관리와 설정은 프로필 화면에서 들어간다
    { to: '/search', label: '검색', Icon: Search, className: 'hidden' },
    ...TABS.map((tab) => ({ ...tab, className: 'flex' })),
    // PC에서는 의견 보내기와 함께 메뉴의 맨 아래에 붙인다
    ...(me.role === 'ADMIN' ? [{ to: '/admin', label: '관리', Icon: ShieldCheck, className: 'hidden md:order-1' }] : []),
    { to: '/settings', label: '설정', Icon: Settings, className: 'hidden md:order-1' },
  ];
  const hasUnread = useUnreadUpdates().length > 0;
  // 소식은 폰에서는 프로필 안의 설정에, PC에서는 메뉴의 설정에 있다
  const dots: Record<string, string | false> = {
    '/me': me.doneFeedbackCount ? '' : hasUnread && 'md:hidden',
    '/settings': hasUnread && '',
  };
  // 기기마다 화면 너비가 달라 계정이 아니라 기기에 저장한다
  const [isFolded, setIsFolded] = useState(() => localStorage.getItem(FOLDED_KEY) === 'true');
  const FoldIcon = isFolded ? PanelLeftOpen : PanelLeftClose;

  const handleFold = () => {
    localStorage.setItem(FOLDED_KEY, String(!isFolded));
    setIsFolded(!isFolded);
  };

  const { pathname } = useLocation();
  const feedbackMenu = useRef<HTMLButtonElement>(null);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  const handleFeedback = () => {
    // 의견 보내기 화면에는 쓰는 칸이 이미 있다
    if (pathname === '/feedback') document.getElementById('feedback-content')?.focus();
    else setIsFeedbackOpen(!isFeedbackOpen);
  };

  useShortcuts({ BracketRight: handleFold, KeyF: handleFeedback });

  return (
    <div className="md:flex">
      <nav
        aria-label="주 메뉴"
        className={`fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-card px-2 py-1.5 md:sticky md:inset-x-auto md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:gap-1 md:overflow-y-auto md:border-t-0 md:border-r md:py-4 ${isFolded ? 'md:w-20' : 'md:w-52 md:px-3'}`}
      >
        <div className={`mb-3 hidden items-center md:flex ${isFolded ? 'justify-center' : 'justify-between pl-3'}`}>
          {!isFolded && <p className="text-2xl font-bold">또바기</p>}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="메뉴 접기"
                aria-pressed={isFolded}
                aria-keyshortcuts="]"
                // 키보드로 접을 때는 기다리지 않게 바로 바꾼다
                onClick={({ detail }) => (detail ? processCrossFade(handleFold) : handleFold())}
                className="grid size-12 place-items-center rounded-md text-muted-foreground outline-ring hover:bg-accent focus-visible:outline-3"
              >
                <FoldIcon aria-hidden="true" className="size-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{isFolded ? '메뉴 펼치기' : '메뉴 접기'} ( ] )</TooltipContent>
          </Tooltip>
        </div>
        {tabs.map(({ to, label, Icon, className }) => (
          <NavLink
            key={to}
            to={to}
            // 긴 화면을 내려 보다가 탭을 옮기면 새 화면도 내려간 채로 열리는 것을 막는다
            onClick={() => scrollTo(0, 0)}
            className={`${className} ${processItemClass(isFolded)}`}
          >
            <span className="relative">
              <Icon aria-hidden="true" className="size-6" />
              {typeof dots[to] === 'string' && <NewDot className={`absolute -top-0.5 -right-1 ${dots[to]}`} />}
            </span>
            <span className={`flex items-baseline gap-1 ${isFolded ? '' : 'md:flex-1 md:justify-between'}`}>
              {label}
              {to === '/admin' && !!me.newFeedbackCount && (
                <span className={isFolded ? '' : 'text-sm'}>
                  <span className="sr-only">새 의견 </span>
                  {me.newFeedbackCount}
                </span>
              )}
            </span>
          </NavLink>
        ))}
        {/* 폰에서는 화면 위에 떠 있는 버튼으로 연다 */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              ref={feedbackMenu}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isFeedbackOpen}
              aria-keyshortcuts="F"
              onClick={handleFeedback}
              className={`hidden outline-ring focus-visible:outline-3 focus-visible:-outline-offset-3 aria-expanded:bg-accent aria-expanded:text-primary md:mt-auto ${processItemClass(isFolded)}`}
            >
              <MessageSquareText aria-hidden="true" className="size-6" />
              {isFolded ? '의견' : '의견 보내기'}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">의견 보내기 ( F )</TooltipContent>
        </Tooltip>
      </nav>
      {/* 맨 아래 줄까지 내리면 잠깐 뜨는 알림에 가리지 않을 만큼 비워 둔다 */}
      <main className="min-w-0 flex-1 overflow-x-clip pb-32 md:pb-16">{children}</main>
      <QuickFeedback menu={feedbackMenu} isOpen={isFeedbackOpen} onOpenChange={setIsFeedbackOpen} />
    </div>
  );
};
