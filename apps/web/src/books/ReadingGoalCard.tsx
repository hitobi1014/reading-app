import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { usePlan } from '@/plans/usePlan';
import { LoadState } from '@/tasks/LoadState';
import { processToday } from '@/tasks/task';
import type { BookListItem } from './book';
import { ReadingGoalSheet } from './ReadingGoalSheet';

type Props = {
  books: BookListItem[];
  onSaved: (text: string) => void;
};

/** 남은 달에 얼마나 읽으면 되는지. 이번 달도 남은 달로 센다 */
const processGoalText = (count: number, target: number, month: number) => {
  if (count > target) return `목표를 이뤘어요! ${count - target}권 더 읽었어요.`;
  if (count === target) return '목표를 이뤘어요!';
  const left = target - count;
  if (month === 12) return `목표까지 ${left}권 남았어요.`;
  return `목표까지 ${left}권. 한 달에 ${Math.ceil(left / (13 - month))}권씩 읽으면 돼요.`;
};

/** 올해 읽기로 한 책의 수와 지금까지 읽은 수 */
export const ReadingGoalCard = ({ books, onSaved }: Props) => {
  const today = processToday();
  const year = Number(today.slice(0, 4));
  const { plan, isFailed, processLoad } = usePlan('year', `${year}-01-01`);
  const [isEditing, setIsEditing] = useState(false);
  // 다시 읽은 책도 한 권으로 센다. 연간 플랜의 완독한 책과 같은 수다
  const processCount = (value: number) =>
    books.filter(({ status, finishedOn }) => status === 'FINISHED' && finishedOn?.startsWith(`${value}-`)).length;
  const count = processCount(year);
  const target = plan?.bookTarget;
  const percent = target ? Math.floor((count / target) * 100) : 0;

  return (
    <Card>
      {!plan || isFailed ? (
        <CardContent>
          <LoadState name="독서 목표를" isLoaded={!!plan} isFailed={isFailed} onRetry={processLoad} />
        </CardContent>
      ) : target ? (
        <>
          <CardHeader className="pr-1">
            <CardTitle>{year}년 독서 목표</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-12 text-muted-foreground"
              aria-label="독서 목표 바꾸기"
              title="독서 목표 바꾸기"
              onClick={() => setIsEditing(true)}
            >
              <Pencil aria-hidden="true" className="size-5" />
            </Button>
          </CardHeader>
          <CardContent className="gap-2 tabular-nums">
            <p className="flex items-baseline justify-between gap-3">
              <span>
                <strong className="text-2xl">{count}권</strong> <span className="text-muted-foreground">/ {target}권</span>
              </span>
              <strong>{percent}%</strong>
            </p>
            <span aria-hidden="true" className="block h-3 overflow-hidden rounded-sm bg-muted">
              <span className="block h-full bg-primary" style={{ width: `${Math.min(100, percent)}%` }} />
            </span>
            <p className="text-sm text-muted-foreground">{processGoalText(count, target, Number(today.slice(5, 7)))}</p>
          </CardContent>
        </>
      ) : (
        <CardContent className="grid-cols-[1fr_auto] items-center">
          <p>올해 몇 권을 읽을지 정해 보세요.</p>
          <Button type="button" onClick={() => setIsEditing(true)}>
            목표 정하기
          </Button>
        </CardContent>
      )}
      {isEditing && (
        <ReadingGoalSheet
          year={year}
          target={target ?? null}
          lastCount={processCount(year - 1)}
          onClose={() => setIsEditing(false)}
          onSaved={(text) => {
            setIsEditing(false);
            onSaved(text);
            void processLoad();
          }}
        />
      )}
    </Card>
  );
};
