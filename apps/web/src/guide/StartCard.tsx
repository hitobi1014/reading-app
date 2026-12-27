import { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { TaskDialog } from '@/tasks/TaskDialog';
import { processToday } from '@/tasks/task';
import { type Start, START_STEPS } from './useStart';

type Props = { start: Start; onHide: () => void; onSaved: (text: string) => void };

const ROW_CLASS =
  'flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3';

/** 처음 온 사람이 네 가지를 직접 해 보며 익히는 카드. 실제로 하면 저절로 체크된다 */
export const StartCard = ({ start, onHide, onSaved }: Props) => {
  const [isAdding, setIsAdding] = useState(false);
  const doneCount = START_STEPS.filter(({ key }) => start[key]).length;
  const isFinished = doneCount === START_STEPS.length;

  return (
    <Card className="overflow-hidden pb-0">
      <CardHeader>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <CardTitle>시작하기</CardTitle>
          <span className="text-sm text-muted-foreground tabular-nums">
            {START_STEPS.length}개 중 {doneCount}개 했어요
          </span>
        </div>
        <Button type="button" variant="ghost" className="-mr-3 px-3 text-sm text-muted-foreground" onClick={onHide}>
          {isFinished ? '닫기' : '그만 보기'}
        </Button>
      </CardHeader>
      <div aria-hidden="true" className="mx-4 h-2 overflow-hidden rounded-[2px] bg-muted">
        <div
          className="h-full bg-moon motion-safe:transition-[width]"
          style={{ width: `${(doneCount / START_STEPS.length) * 100}%` }}
        />
      </div>
      <ul className="grid @3xl:grid-cols-2">
        {START_STEPS.map((step) => {
          const content = (
            <>
              <span aria-hidden="true" className="size-6 shrink-0 rounded-sm border border-input" />
              <span className="min-w-0 flex-1">
                {step.title}
                <span className="block text-sm text-muted-foreground">{step.text}</span>
              </span>
              <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
            </>
          );
          return (
            <li key={step.key} className="border-t">
              {start[step.key] ? (
                <div className="flex min-h-16 items-center gap-3 px-4 py-2 text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className="grid size-6 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground"
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                  <s>{step.title}</s>
                  <span className="sr-only">완료</span>
                </div>
              ) : 'to' in step ? (
                <Link to={step.to} onClick={() => scrollTo(0, 0)} className={ROW_CLASS}>
                  {content}
                </Link>
              ) : (
                <button type="button" onClick={() => setIsAdding(true)} className={ROW_CLASS}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {isAdding && (
        <TaskDialog
          defaultDate={processToday()}
          onClose={() => setIsAdding(false)}
          onSaved={(text) => {
            setIsAdding(false);
            onSaved(text);
          }}
        />
      )}
    </Card>
  );
};
