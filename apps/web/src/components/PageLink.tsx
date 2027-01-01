import type { MouseEvent } from 'react';
import { Link, type LinkProps, useNavigate } from 'react-router';
import { processPageMotion } from './pageMotion';

type Props = Omit<LinkProps, 'to'> & {
  to: string;
  /** 상세에서 돌아가는 링크인지 */
  isBack?: boolean;
};

/**
 * 상세를 열거나 상세에서 돌아가는 링크. 링크나 같은 줄에 표지가 있으면 상세의 표지 자리로 옮겨 간다.
 * 상세에서 표지를 바로 그릴 수 있게 state의 preview에 책이나 공부를 담는다
 */
export const PageLink = ({ to, isBack = false, state, onClick, ...props }: Props) => {
  const navigate = useNavigate();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    // 새 탭으로 여는 것은 브라우저에 맡긴다
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    processPageMotion(event.currentTarget, isBack, () => {
      void navigate(to, { state });
      if (!isBack) scrollTo(0, 0);
    });
  };

  return <Link to={to} state={state} onClick={handleClick} {...props} />;
};
