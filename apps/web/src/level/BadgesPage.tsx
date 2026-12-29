import { Check, ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { BOOK_GENRES } from '@/books/book';
import { LIST_CLASS } from '@/components/list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { BADGE_GROUPS, GENRE_BADGES, processBadge } from './badge';
import { BadgeItem } from './BadgeItem';
import { GenreFill } from './GenreFill';
import { useLevel } from './useLevel';

const dateFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' });

export const BadgesPage = () => {
  const { level, isFailed, processLoad } = useLevel();
  const badges = level?.badges ?? [];

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/me" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          프로필
        </Link>
        <h1 className="text-3xl">컬렉션</h1>
        {level && (
          <p className="text-muted-foreground tabular-nums">
            배지 {badges.length}개 중 {badges.filter(({ earnedAt }) => earnedAt).length}개를 받았어요. 한번 받은 배지는 기록을
            지워도 남아요.
          </p>
        )}
      </div>
      <LoadState name="컬렉션을" isLoaded={!!level} isFailed={isFailed} onRetry={processLoad} />
      {level && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {BADGE_GROUPS.map((group) => (
            <Card key={group.title}>
              <CardHeader>
                <CardTitle>{group.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className={LIST_CLASS}>
                  {badges
                    .filter(({ key }) => key in group.badges)
                    .map(({ key, value, target, earnedAt }) => {
                      const { name, condition, Icon } = group.badges[key];
                      return (
                        <BadgeItem
                          key={key}
                          Icon={Icon}
                          isEarned={!!earnedAt}
                          title={earnedAt ? name : condition}
                          detail={earnedAt ? `${condition}, ${dateFormat.format(new Date(earnedAt))}` : `${value} / ${target}`}
                        />
                      );
                    })}
                </ul>
              </CardContent>
            </Card>
          ))}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>장르</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                한 장르에서 5, 10, 30, 50, 100, 500, 1000권을 완독할 때마다 배지가 올라가요. 책의 장르는 책 수정에서 골라요. 받은
                배지를 누르면 지금까지 받은 단계를 볼 수 있어요.
              </p>
              <GenreFill onFilled={processLoad} />
              <ul className={`${LIST_CLASS} lg:grid lg:grid-cols-2 lg:divide-y-0`}>
                {BOOK_GENRES.map(({ value: genre, label }) => {
                  const steps = badges.filter(({ key }) => key.startsWith(`${genre}_`));
                  const earned = steps.findLast(({ earnedAt }) => earnedAt);
                  const next = steps.find(({ earnedAt }) => !earnedAt);
                  return (
                    <BadgeItem
                      key={genre}
                      Icon={GENRE_BADGES[genre].Icon}
                      isEarned={!!earned}
                      title={earned ? processBadge(earned.key).name : `${label} ${steps[0].target}권 완독`}
                      detail={
                        earned
                          ? `${label} ${earned.value}권${next ? `, 다음 배지는 ${next.target}권` : ''}`
                          : `${steps[0].value} / ${steps[0].target}`
                      }
                    >
                      {earned && (
                        <div className="grid gap-3 tabular-nums">
                          <h3 className="font-semibold">지금까지 받은 배지</h3>
                          <ul className="grid gap-2">
                            {steps.map(
                              ({ key, target, earnedAt }) =>
                                earnedAt && (
                                  <li key={key} className="flex items-center gap-2">
                                    <Check aria-hidden="true" className="size-5 shrink-0 text-primary" />
                                    <strong className="w-16">{target}권</strong>
                                    <span className="text-muted-foreground">{dateFormat.format(new Date(earnedAt))}</span>
                                  </li>
                                ),
                            )}
                          </ul>
                          {next && (
                            <div className="grid gap-2 border-t pt-3">
                              <p>
                                다음 {next.target}권 배지까지 <strong>{next.target - next.value}권</strong>
                              </p>
                              <span aria-hidden="true" className="block h-2 overflow-hidden rounded-sm bg-muted">
                                <span
                                  className="block h-full bg-primary"
                                  style={{ width: `${(next.value / next.target) * 100}%` }}
                                />
                              </span>
                              <p className="text-sm text-muted-foreground">
                                {next.value} / {next.target}권
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </BadgeItem>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
