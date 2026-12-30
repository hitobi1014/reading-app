import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { processSortPlanned } from '@/books/book';
import { OPTION_CLASS } from '@/components/option';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { PlannedStudies } from './PlannedStudies';
import { processSortStudies, processStudyRequest, type Study } from './study';
import { StudiesHeader } from './StudiesHeader';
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
  PLANNED: '앞으로 할 공부가 여기에 모여요. 위의 ‘공부 추가’를 누르면 예정으로 넣을 수 있어요.',
  DONE: '끝낸 공부가 여기에 쌓여요.',
  DROPPED: '멈춘 공부가 없어요.',
};

export const StudiesPage = () => {
  const [params, setParams] = useSearchParams();
  const { studies, setStudies, isFailed, processLoad } = useStudies();
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const tab = TABS.find(({ value }) => value === params.get('status'))?.value ?? 'ACTIVE';
  const tabStudies = studies?.filter((study) => processTab(study) === tab) ?? [];
  // 예정은 정한 순서대로, 나머지는 최근 것부터 보여 준다
  const shown = tab === 'PLANNED' ? processSortPlanned(tabStudies) : processSortStudies(tabStudies);
  // 공부한 날보다 끝낸 날이 최근인 것이 앞이다
  if (tab === 'DONE') shown.sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? ''));

  const handleReorder = async (ids: string[]) => {
    setNotice(null);
    setStudies(
      (current) =>
        current &&
        current.map((study) => (ids.includes(study.id) ? { ...study, sortOrder: ids.indexOf(study.id) } : study)),
    );
    const response = await processStudyRequest('PUT', '/order', { ids });
    if (response?.ok) return;
    setNotice({ text: '순서를 저장하지 못했어요. 연결을 확인하고 다시 옮겨 주세요.' });
    await processLoad();
  };

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-5 py-6">
      <StudiesHeader current="/studies" isPlanned={tab === 'PLANNED'} />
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
          {tab === 'PLANNED' && shown.length > 0 && <PlannedStudies studies={shown} onReorder={handleReorder} />}
          {tab !== 'PLANNED' && shown.length > 0 && (
            <StudyList
              studies={shown}
              back={{ to: `/studies${tab === 'ACTIVE' ? '' : `?status=${tab}`}`, label: '공부' }}
            />
          )}
          {shown.length === 0 && <p className="text-muted-foreground">{EMPTY_TEXT[tab]}</p>}
        </>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
