import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
  title: string;
  emptyText: string;
  resolution: string | null;
  focuses: { id: string; type: 'GOAL' | 'HABIT'; title: string; text: string }[];
  /** 목표를 열었다가 돌아올 곳 */
  back: { to: string; label: string };
  onEdit: () => void;
};

/** 월간과 연간의 한 줄 다짐과 고른 목표 */
export const PlanGoalCard = ({ title, emptyText, resolution, focuses, back, onEdit }: Props) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
      <Button type="button" variant="outline" onClick={onEdit}>
        {focuses.length || resolution ? '수정' : '목표 정하기'}
      </Button>
    </CardHeader>
    <CardContent>
      {resolution && <p className="text-lg wrap-anywhere">{resolution}</p>}
      {focuses.length > 0 && (
        <ul className={LIST_CLASS}>
          {focuses.map((focus) => (
            <li key={focus.id}>
              <Link
                to={`/${focus.type === 'GOAL' ? 'goals' : 'habits'}/${focus.id}`}
                state={{ back }}
                onClick={() => scrollTo(0, 0)}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
              >
                <span className="min-w-0 wrap-anywhere">
                  {focus.title}
                  <span className="block text-sm text-muted-foreground">{focus.text}</span>
                </span>
                <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!focuses.length && !resolution && <p className="text-muted-foreground">{emptyText}</p>}
    </CardContent>
  </Card>
);
