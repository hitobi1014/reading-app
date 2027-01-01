import { useEffect, useState } from 'react';
import { PageGuide } from '@/guide/PageGuide';
import {
  Award,
  ChevronRight,
  type LucideIcon,
  MessageSquareText,
  Pencil,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import type { Me } from './App';
import { BookshopScene } from './BookshopScene';
import { LevelCard } from './level/LevelCard';
import { QuestCard } from './level/QuestCard';
import { useLevel } from './level/useLevel';
import { Raccoon } from './Raccoon';
import { NicknameSheet } from './settings/NicknameSheet';
import { NewDot } from './updates/NewDot';
import { useUnreadUpdates } from './updates/updates';
import { LoadState } from './tasks/LoadState';

type Props = { me: Me; onNicknameChange: (nickname: string) => void };

export const MePage = ({ me, onNicknameChange }: Props) => {
  const [isNaming, setIsNaming] = useState(false);
  const hasUnread = useUnreadUpdates().length > 0;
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
      <div className="mx-auto grid max-w-2xl gap-4 px-5 py-6">
        <div className="flex items-center gap-1">
          <h1 className="min-w-0 text-3xl wrap-anywhere">{me.nickname} 님</h1>
          {/* 누르는 자리는 48px로 두고 음수 여백으로 제목 줄의 높이를 지킨다 */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="닉네임 변경"
            onClick={() => setIsNaming(true)}
            className="-my-3 size-12 text-muted-foreground"
          >
            <Pencil aria-hidden="true" className="size-5" />
          </Button>
          <PageGuide page="프로필" />
        </div>
        {isNaming && <NicknameSheet nickname={me.nickname} onClose={() => setIsNaming(false)} onSaved={onNicknameChange} />}
        <LoadState name="레벨을" isLoaded={!!level} isFailed={isFailed} onRetry={processLoad} />
        {level && (
          <>
            <LevelCard level={level} />
            <QuestCard quests={level.quests} />
          </>
        )}
        <ul className={LIST_CLASS}>
          {(
            [
              { to: '/badges', label: '배지', Icon: Award },
              {
                to: '/feedback',
                label: '의견 보내기',
                Icon: MessageSquareText,
                newText: me.doneFeedbackCount ? '반영했어요' : '',
              },
              { to: '/settings', label: '설정', Icon: Settings, isNew: hasUnread },
              ...(me.role === 'ADMIN'
                ? [
                    {
                      to: '/admin',
                      label: '관리',
                      Icon: ShieldCheck,
                      newText: me.newFeedbackCount ? `새 의견 ${me.newFeedbackCount}개` : '',
                    },
                  ]
                : []),
            ] as { to: string; label: string; Icon: LucideIcon; newText?: string; isNew?: boolean }[]
          ).map(({ to, label, Icon, newText, isNew }) => (
            <li key={to}>
              <Link
                to={to}
                onClick={() => scrollTo(0, 0)}
                className="flex min-h-14 items-center gap-3 px-4 font-semibold outline-ring hover:bg-accent/50 focus-visible:outline-3"
              >
                <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
                <span className="flex-1">{label}</span>
                {newText && <span className="text-sm text-primary">{newText}</span>}
                {isNew && <NewDot />}
                <ChevronRight aria-hidden="true" className="text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};
