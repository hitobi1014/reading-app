import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { processDateText } from '@/tasks/task';
import { type Study, STUDY_STATUSES } from './study';
import { StudyBar } from './StudyBar';
import { StudyCover } from './StudyCover';

type Props = {
  studies: Study[];
  /** 상세에서 돌아올 곳. 없으면 공부 목록 */
  back?: { to: string; label: string };
};

const processDetail = ({ status, doneOn, dayCount, lastLogOn }: Study) => {
  if (status === 'DONE' && doneOn) return `${processDateText(doneOn)}에 끝냄`;
  return lastLogOn ? `${dayCount}일 공부, 마지막은 ${processDateText(lastLogOn)}` : '아직 기록이 없어요';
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
          <span className="grid min-w-0 flex-1 gap-1.5">
            <strong className="line-clamp-2 font-semibold wrap-anywhere">{study.title}</strong>
            {study.percent !== null && study.status !== 'PLANNED' && (
              <>
                <StudyBar percent={study.percent} />
                <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                  <span>
                    {study.doneCount} / {study.total}
                    {study.unit}
                  </span>
                  <span>{study.percent}%</span>
                </span>
              </>
            )}
            {study.status === 'PLANNED'
              ? study.total && (
                  <span className="text-sm text-muted-foreground">
                    전체 {study.total}
                    {study.unit}
                  </span>
                )
              : (study.percent === null || study.status !== 'ACTIVE') && (
                  <span className="text-sm text-muted-foreground">
                    {study.status !== 'DONE' &&
                      study.status !== 'ACTIVE' &&
                      `${STUDY_STATUSES.find(({ value }) => value === study.status)!.label}, `}
                    {processDetail(study)}
                  </span>
                )}
          </span>
          <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </Link>
      </li>
    ))}
  </ul>
);
