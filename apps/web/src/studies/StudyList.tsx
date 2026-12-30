import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import type { Study } from './study';
import { StudyCover } from './StudyCover';
import { StudySummary } from './StudySummary';

type Props = {
  studies: Study[];
  /** 상세에서 돌아올 곳. 없으면 공부 목록 */
  back?: { to: string; label: string };
};

export const StudyList = ({ studies, back }: Props) => (
  <ul className={LIST_CLASS}>
    {studies.map((study) => (
      <li key={study.id}>
        <Link
          to={`/studies/${study.id}`}
          state={{ back }}
          onClick={() => scrollTo(0, 0)}
          className="flex items-center gap-3 py-3.5 pr-3 pl-4 hover:bg-accent/50"
        >
          <StudyCover study={study} />
          <StudySummary study={study} />
          <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </Link>
      </li>
    ))}
  </ul>
);
