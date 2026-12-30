import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Goal } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { processSortStudies, STUDY_STATUSES } from './study';
import { StudyList } from './StudyList';
import { useStudies } from './useStudies';

type Props = { goal: Goal };

/** 프로젝트에 연결한 공부. 공부 중인 것이 맨 위다 */
export const GoalStudies = ({ goal }: Props) => {
  const { studies, isFailed, processLoad } = useStudies();
  const linked = processSortStudies(studies?.filter((study) => study.goal?.id === goal.id) ?? []);
  const goalStudies = STUDY_STATUSES.flatMap(({ value }) => linked.filter(({ status }) => status === value));

  return (
    <Card>
      <CardHeader>
        <CardTitle>공부</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="공부를" isLoaded={!!studies} isFailed={isFailed} onRetry={processLoad} />
        {goalStudies.length > 0 && (
          <>
            <StudyList studies={goalStudies} back={{ to: `/goals/${goal.id}`, label: '프로젝트' }} />
            <p className="text-sm text-muted-foreground">
              {goal.measure === 'STUDIES'
                ? '전체 분량이 없는 공부와 그만둔 공부는 평균에서 빼요.'
                : '공부는 진행률에 넣지 않아요. 공부로 재려면 프로젝트의 ‘수정’에서 바꿀 수 있어요.'}
            </p>
          </>
        )}
        {studies && !goalStudies.length && (
          <>
            <p className="text-muted-foreground">
              과목이나 교재, 강의를 모아 보세요. 공부를 추가할 때나 공부 화면의 ‘수정’에서 연결할 수 있어요.
            </p>
            <Link to="/studies" onClick={() => scrollTo(0, 0)} className="flex min-h-12 items-center justify-between">
              공부로 가기
              <ChevronRight aria-hidden="true" className="text-muted-foreground" />
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );
};
