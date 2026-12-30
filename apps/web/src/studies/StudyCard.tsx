import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { CARD_LINK_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { processSortStudies } from './study';
import { StudyList } from './StudyList';
import { useStudies } from './useStudies';

/** 목표 화면의 공부 중인 것 */
export const StudyCard = () => {
  const { studies, isFailed, processLoad } = useStudies();
  const active = processSortStudies(studies?.filter(({ status }) => status === 'ACTIVE') ?? []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>공부</CardTitle>
        <Button asChild variant="outline">
          <Link to="/studies/add" onClick={() => scrollTo(0, 0)}>
            공부 추가
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <LoadState name="공부를" isLoaded={!!studies} isFailed={isFailed} onRetry={processLoad} />
        {active.length > 0 && <StudyList studies={active} back={{ to: '/goals', label: '목표' }} />}
        {studies && !active.length && (
          <p className="text-muted-foreground">
            {studies.length
              ? '지금 공부 중인 것이 없어요.'
              : '교재나 강의, 어학 공부를 추가해 보세요. 어디까지 했는지 남기고 진행률을 볼 수 있어요.'}
          </p>
        )}
        {!!studies?.length && (
          <Link to="/studies" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
            공부 {studies.length}개 모두 보기
            <ChevronRight aria-hidden="true" className="shrink-0" />
          </Link>
        )}
      </CardContent>
    </Card>
  );
};
