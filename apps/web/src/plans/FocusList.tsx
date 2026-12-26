import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import type { Focus } from './plan';

type Props = {
  focuses: Focus[];
  /** 습관 화면에서 돌아올 곳 */
  back: { to: string; label: string };
};

export const processFocusText = ({ type, taskCount, doneCount, habits }: Focus) => {
  if (type === 'HABIT')
    return habits[0].target ? `${habits[0].count}/${habits[0].target}일` : `${habits[0].count}일, 이 주에는 쉬어요`;
  return (
    [
      ...(taskCount ? [`할 일 ${doneCount}/${taskCount}개`] : []),
      ...habits.map(({ title, count, target }) => `${title} ${count}/${target}일`),
    ].join(', ') || '이 주에 날짜를 정한 할 일이 없어요'
  );
};

export const FocusList = ({ focuses, back }: Props) => (
  <ul className={LIST_CLASS}>
    {focuses.map((focus) => {
      const { id, type, title, taskCount, doneCount, habits } = focus;
      const total = habits.reduce((sum, { target }) => sum + target, taskCount);
      // 목표보다 더 한 습관이 다른 것의 모자란 만큼을 채우지 않게 한다
      const done = habits.reduce((sum, { count, target }) => sum + Math.min(count, target), doneCount);
      return (
        <li key={id}>
          <Link
            to={`/${type === 'GOAL' ? 'goals' : 'habits'}/${id}`}
            state={{ back }}
            onClick={() => scrollTo(0, 0)}
            className="flex min-h-14 items-center gap-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
          >
            <span className="grid min-w-0 flex-1 gap-1">
              <span className="wrap-anywhere">{title}</span>
              <span className="text-sm text-muted-foreground wrap-anywhere">{processFocusText(focus)}</span>
              {total > 0 && (
                <span aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-sm bg-muted">
                  <span className="block h-full bg-primary transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
                </span>
              )}
            </span>
            <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Link>
        </li>
      );
    })}
  </ul>
);
