import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { CARD_LINK_CLASS, LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import type { NoticeContent } from '@/tasks/Notice';
import { processSortStudies, processStudyRequest, type Study } from './study';
import { StudyCover } from './StudyCover';
import { StudyDialog } from './StudyDialog';
import { StudyLogSheet } from './StudyLogSheet';
import { StudySummary } from './StudySummary';
import { useStudies } from './useStudies';

type Props = {
  /** 0이 아니면 공부를 불러오자마자 기록할 수 있게 한다. 다시 요청할 때마다 늘어난다 */
  logRequest: number;
  onNotice: (notice: NoticeContent) => void;
};

const SHOWN_COUNT = 3;

/** 홈에서 공부 중인 것을 눌러 바로 기록한다. 공부 중인 것이 없으면 보이지 않는다 */
export const ActiveStudies = ({ logRequest, onNotice }: Props) => {
  const card = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { studies, isFailed, processLoad } = useStudies();
  const [logging, setLogging] = useState<Study | null>(null);
  const [editing, setEditing] = useState<Study | null>(null);
  const active = processSortStudies(studies?.filter(({ status }) => status === 'ACTIVE') ?? []);

  useEffect(() => {
    if (!logRequest || !studies) return;
    if (!active.length) return void navigate('/studies/add');
    // 여러 개를 공부하고 있으면 무엇인지 고르도록 카드까지만 데려간다
    if (active.length === 1) return setLogging(active[0]);
    card.current?.scrollIntoView({ block: 'center' });
    card.current?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
  }, [logRequest, !!studies]);

  const handleChanged = (notice: NoticeContent) => {
    onNotice(notice);
    void processLoad();
  };

  const handleFinish = async ({ id, startOn }: Study) => {
    const response = await processStudyRequest('PATCH', `/${id}`, { status: 'DONE' });
    if (!response?.ok) return onNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    handleChanged({
      text: '공부를 끝냈어요!',
      onUndo: async () => {
        const undone = await processStudyRequest('PATCH', `/${id}`, { status: 'ACTIVE', startOn });
        handleChanged({ text: undone?.ok ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
      },
    });
  };

  if (!active.length && !isFailed) return null;

  return (
    <Card ref={card}>
      <CardHeader>
        <CardTitle>공부</CardTitle>
      </CardHeader>
      <CardContent>
        <LoadState name="공부를" isLoaded={!!studies} isFailed={isFailed} onRetry={processLoad} />
        {active.length > 0 && (
          <ul className={LIST_CLASS}>
            {active.slice(0, SHOWN_COUNT).map((study) => (
              <li key={study.id}>
                <div className="flex">
                  <button
                    type="button"
                    aria-label={`${study.title} 공부 기록`}
                    onClick={() => setLogging(study)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                  >
                    <StudyCover study={study} />
                    <StudySummary study={study} />
                  </button>
                  <Link
                    to={`/studies/${study.id}`}
                    state={{ back: { to: '/', label: '홈' } }}
                    onClick={() => scrollTo(0, 0)}
                    aria-label={`${study.title} 자세히 보기`}
                    className="grid w-12 shrink-0 place-items-center text-muted-foreground outline-ring hover:bg-accent/50 focus-visible:outline-3"
                  >
                    <ChevronRight aria-hidden="true" />
                  </Link>
                </div>
                {study.pace === 'OVERDUE' && (
                  <div className="grid grid-cols-2 gap-2 px-4 pt-1 pb-4">
                    <Button type="button" variant="outline" onClick={() => setEditing(study)}>
                      목표일 바꾸기
                    </Button>
                    <Button type="button" onClick={() => handleFinish(study)}>
                      공부 끝내기
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {active.length > SHOWN_COUNT && (
          <Link to="/studies" onClick={() => scrollTo(0, 0)} className={CARD_LINK_CLASS}>
            공부 중인 것 {active.length}개 모두 보기
            <ChevronRight aria-hidden="true" />
          </Link>
        )}
      </CardContent>
      {logging && <StudyLogSheet study={logging} onClose={() => setLogging(null)} onChanged={handleChanged} />}
      {editing && (
        <StudyDialog
          study={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            handleChanged({ text: '바꾼 내용을 저장했어요.' });
          }}
        />
      )}
    </Card>
  );
};
