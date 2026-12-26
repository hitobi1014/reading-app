import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { BodyLogs } from './BodyLogs';

/** 프로젝트가 없어도 몸의 수치를 꾸준히 적는 곳 */
export const BodyPage = () => {
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  return (
    <div className="mx-auto grid max-w-2xl gap-2 px-5 py-6">
      <Link to="/goals" className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
        <ChevronLeft aria-hidden="true" />
        목표
      </Link>
      <BodyLogs onChanged={setNotice} />
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
