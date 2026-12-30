import { ChevronLeft } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/tasks/LoadState';
import { processSortStudies, type Study } from './study';
import { StudyList } from './StudyList';
import { useStudies } from './useStudies';

// 잠시 중단한 공부와 그만둔 공부는 한 칸에 모으고 공부마다 표시한다
const TABS = [
  { value: 'ACTIVE', label: '공부 중' },
  { value: 'PLANNED', label: '예정' },
  { value: 'DONE', label: '끝냄' },
  { value: 'DROPPED', label: '중단' },
] as const;

const processTab = ({ status }: Study) => (status === 'PAUSED' ? 'DROPPED' : status);

const EMPTY_TEXT = {
  ACTIVE: '공부 중인 것이 없어요. 교재나 강의, 어학 공부를 추가해 보세요.',
  PLANNED: '앞으로 할 공부가 여기에 모여요. 시작일을 비우고 추가하면 돼요.',
  DONE: '끝낸 공부가 여기에 쌓여요.',
  DROPPED: '멈춘 공부가 없어요.',
};

export const StudiesPage = () => {
  const [params, setParams] = useSearchParams();
  const { studies, isFailed, processLoad } = useStudies();
  const tab = TABS.find(({ value }) => value === params.get('status'))?.value ?? 'ACTIVE';
  const shown = processSortStudies(studies?.filter((study) => processTab(study) === tab) ?? []);
  // 공부한 날보다 끝낸 날이 최근인 것이 앞이다
  if (tab === 'DONE') shown.sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? ''));

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-5 py-6">
      <div>
        <Link to="/goals" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          목표
        </Link>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h1 className="text-3xl">공부</h1>
          <Button asChild>
            <Link to="/studies/add" onClick={() => scrollTo(0, 0)}>
              공부 추가
            </Link>
          </Button>
        </div>
      </div>
      <LoadState name="공부를" isLoaded={!!studies} isFailed={isFailed} onRetry={processLoad} />
      {studies && (
        <>
          <fieldset className="grid grid-cols-4 gap-1">
            <legend className="sr-only">공부 상태</legend>
            {TABS.map(({ value, label }) => (
              <label key={value} className={`${OPTION_CLASS} h-14 content-center text-center text-sm`}>
                <input
                  type="radio"
                  name="study-status"
                  className="sr-only"
                  checked={tab === value}
                  onChange={() => setParams(value === 'ACTIVE' ? {} : { status: value }, { replace: true })}
                />
                {label}
                <span className="tabular-nums">{studies.filter((study) => processTab(study) === value).length}개</span>
              </label>
            ))}
          </fieldset>
          {shown.length > 0 ? (
            <StudyList
              studies={shown}
              back={{ to: `/studies${tab === 'ACTIVE' ? '' : `?status=${tab}`}`, label: '공부' }}
            />
          ) : (
            <p className="text-muted-foreground">{EMPTY_TEXT[tab]}</p>
          )}
        </>
      )}
    </div>
  );
};
