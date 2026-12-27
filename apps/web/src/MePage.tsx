import { useEffect } from 'react';
import { Award, ChartColumn, ChevronRight, MessageSquareText, Settings } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { AdminInvites } from './AdminInvites';
import type { Me } from './App';
import { BookshopScene } from './BookshopScene';
import { LevelCard } from './level/LevelCard';
import { QuestCard } from './level/QuestCard';
import { useLevel } from './level/useLevel';
import { Raccoon } from './Raccoon';
import { LoadState } from './tasks/LoadState';

type Props = { me: Me };

export const MePage = ({ me }: Props) => {
  const { level, isFailed, processLoad } = useLevel();

  // 축하 화면을 한 번 보여 줬으니 다음에 들어올 때는 보이지 않는다
  useEffect(() => {
    if (level && (level.level > level.seenLevel || level.badges.some(({ isSeen }) => !isSeen)))
      void fetch('/api/level/seen', { method: 'PUT' }).catch(() => null);
  }, [level]);

  return (
    <>
      <BookshopScene>
        <Raccoon level={level?.level} className="h-29" />
      </BookshopScene>
      <div className="mx-auto grid max-w-2xl gap-10 px-5 py-6">
        <div className="grid gap-4">
          <div>
            <h1 className="text-3xl">{me.nickname} 님</h1>
            {me.role === 'ADMIN' && <p className="text-muted-foreground">관리자로 로그인했어요.</p>}
          </div>
          <LoadState name="레벨을" isLoaded={!!level} isFailed={isFailed} onRetry={processLoad} />
          {level && (
            <>
              <LevelCard level={level} />
              <QuestCard quests={level.quests} />
            </>
          )}
          <ul className={LIST_CLASS}>
            {[
              { to: '/badges', label: '컬렉션', Icon: Award },
              { to: '/stats', label: '통계', Icon: ChartColumn },
              { to: '/feedback', label: '의견 보내기', Icon: MessageSquareText },
              { to: '/settings', label: '설정', Icon: Settings },
            ].map(({ to, label, Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={() => scrollTo(0, 0)}
                  className="flex min-h-14 items-center gap-3 px-4 font-semibold outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
                  <span className="flex-1">{label}</span>
                  <ChevronRight aria-hidden="true" className="text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {me.role === 'ADMIN' && <AdminInvites />}
      </div>
    </>
  );
};
