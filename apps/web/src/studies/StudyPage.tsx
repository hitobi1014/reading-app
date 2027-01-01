import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Target } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { Button } from '@/components/ui/button';
import { processGoalName } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processPendingStudy, processStudyRequest, STUDY_STATUSES, STUDY_TYPES, type StudyDetail, type StudyLog } from './study';
import { StudyCover } from './StudyCover';
import { StudyDeleteButton } from './StudyDeleteButton';
import { StudyDialog } from './StudyDialog';
import { StudyLogs } from './StudyLogs';
import { StudyLogSheet } from './StudyLogSheet';
import { StudyProgress } from './StudyProgress';

export const StudyPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const back: { to: string; label: string } = location.state?.back ?? { to: '/studies', label: '공부' };
  const [study, setStudy] = useState<StudyDetail | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  /** 열려 있는 기록 창. 고칠 기록이 있으면 그 기록 */
  const [logging, setLogging] = useState<{ log?: StudyLog } | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);

  const processLoad = async () => {
    const response = await processStudyRequest('GET', `/${id}`);
    const isGone = response?.status === 404 || response?.status === 400;
    setIsMissing(isGone);
    setIsFailed(!response?.ok && !isGone);
    if (response?.ok) setStudy(processPendingStudy((await response.json()) as StudyDetail));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  const handleChanged = (content: NoticeContent) => {
    setNotice(content);
    void processLoad();
  };

  const handleStatus = async (
    { status: before, startOn, doneOn }: StudyDetail,
    status: StudyDetail['status'],
    text: string,
  ) => {
    const response = await processStudyRequest('PATCH', `/${id}`, { status });
    if (!response?.ok) return setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    handleChanged({
      text,
      hasRaccoon: status === 'DONE',
      onUndo: async () => {
        const undone = await processStudyRequest('PATCH', `/${id}`, { status: before, startOn, doneOn });
        handleChanged({ text: undone?.ok ? '되돌렸어요.' : '되돌리지 못했어요. 연결을 확인해 주세요.' });
      },
    });
  };

  const shown = isMissing ? null : study;
  /** 불러오는 동안에도 누른 표지가 이어지게, 목록에서 넘겨받은 공부를 먼저 그린다 */
  const head: Pick<StudyDetail, 'type' | 'title' | 'coverUrl'> | null = shown ?? (isMissing ? null : location.state?.preview);
  const type = STUDY_TYPES.find(({ value }) => value === shown?.type);
  const links = [
    { url: shown?.materialUrl, label: `${shown?.type === 'ETC' ? '자료' : type?.label} 보기` },
    { url: shown?.noteUrl, label: '정리 보기' },
  ].flatMap(({ url, label }) => (url ? [{ url, label }] : []));

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <PageLink to={back.to} isBack className="flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          {back.label}
        </PageLink>
        {shown && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
              수정
            </Button>
            <StudyDeleteButton study={shown} onDeleted={() => navigate(back.to, { replace: true })} />
          </div>
        )}
      </div>
      {head && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="grid min-w-0 gap-4">
            <div data-page-cover className="flex gap-4">
              <StudyCover study={head} className="w-28 self-start" />
              <div className="grid min-w-0 content-start gap-1">
                <h1 className="text-2xl leading-snug wrap-anywhere">{head.title}</h1>
                {shown && (
                  <>
                    {shown.author && <p className="wrap-anywhere">{shown.author}</p>}
                    <p className="text-muted-foreground">
                      {type!.label}, {STUDY_STATUSES.find(({ value }) => value === shown.status)!.label}
                    </p>
                  </>
                )}
              </div>
            </div>
            {shown && (
              <>
                {links.length > 0 && (
                  <div className={`grid gap-2 ${links.length > 1 ? 'grid-cols-2' : ''}`}>
                    {links.map(({ url, label }) => (
                      <Button key={label} asChild variant="outline">
                        <a href={url} target="_blank" rel="noreferrer">
                          <ExternalLink aria-hidden="true" />
                          {label}
                          <span className="sr-only">(새 창)</span>
                        </a>
                      </Button>
                    ))}
                  </div>
                )}
                <StudyProgress
                  study={shown}
                  onLog={() => setLogging({})}
                  onEdit={() => setIsEditing(true)}
                  onStatus={(status, text) => handleStatus(shown, status, text)}
                />
                {shown.goal && (
                  <PageLink
                    to={`/goals/${shown.goal.id}`}
                    state={{ back: { to: `/studies/${id}`, label: '공부' } }}
                    className="flex min-h-14 items-center gap-3 rounded-md border bg-card px-4 hover:bg-accent/50"
                  >
                    <Target aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <span className="sr-only">연결한 프로젝트</span>
                    <span className="min-w-0 flex-1 wrap-anywhere">{processGoalName(shown.goal)}</span>
                    <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                  </PageLink>
                )}
              </>
            )}
          </div>
          {shown && <StudyLogs study={shown} onEdit={(log) => setLogging({ log })} onChanged={handleChanged} />}
        </div>
      )}
      {isMissing ? (
        <p>삭제했거나 없는 공부예요. 돌아가 다른 공부를 골라 주세요.</p>
      ) : (
        <LoadState name="공부를" isLoaded={!!study} isFailed={isFailed} onRetry={processLoad} />
      )}
      {isEditing && shown && (
        <StudyDialog
          study={shown}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            handleChanged({ text: '바꾼 내용을 저장했어요.' });
          }}
        />
      )}
      {logging && shown && (
        <StudyLogSheet study={shown} log={logging.log} onClose={() => setLogging(null)} onChanged={handleChanged} />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
