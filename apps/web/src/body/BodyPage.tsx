import { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { type Goal, processGoalRequest } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processToday } from '@/tasks/task';
import { BodyLogs } from './BodyLogs';

/** 프로젝트가 없어도 체성분을 꾸준히 적는 곳. 진행 중인 체성분 프로젝트가 있으면 그 목적으로 보여 준다 */
export const BodyPage = () => {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const processLoad = async () => {
    const response = await processGoalRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setGoals(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  // 목표일이 가까운 순서로 오므로, 여럿이면 가장 먼저 끝나는 것을 따른다
  const goal = goals?.find(({ status, bodyPurpose, startOn }) => status === 'ACTIVE' && bodyPurpose && startOn <= processToday());

  return (
    <div className="mx-auto grid max-w-6xl gap-2 px-5 py-6 lg:px-8">
      <Link to="/goals" className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
        <ChevronLeft aria-hidden="true" />
        목표
      </Link>
      <LoadState name="체성분을" isLoaded={!!goals} isFailed={isFailed} onRetry={processLoad} />
      {goals && <BodyLogs goal={goal} hasAllPeriod onChanged={setNotice} />}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
