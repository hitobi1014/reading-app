import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Pencil } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processDateText, processToday } from '@/tasks/task';
import {
  type CareerLog,
  type CareerWork,
  processCareerPeriod,
  processEmploymentText,
  processLines,
  processMonthsText,
  processWorkPeriod,
} from './career';
import { CareerCopyDialog } from './CareerCopyDialog';
import { CareerDialog } from './CareerDialog';
import { CareerLogDialog } from './CareerLogDialog';
import { useCareers } from './useCareers';
import { WorkDialog } from './WorkDialog';

type Opened = { type: 'CAREER' | 'COPY' } | { type: 'WORK'; work?: CareerWork } | { type: 'LOG'; log?: CareerLog };

export const CareerDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const back: { to: string; label: string } = useLocation().state?.back ?? { to: '/career', label: '경력' };
  const { data, isFailed, processLoad } = useCareers();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const career = data?.careers.find((item) => item.id === id);
  const thisYear = processToday().slice(0, 4);

  const handleSaved = (text: string) => {
    setOpened(null);
    setNotice({ text });
    void processLoad();
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div className="grid gap-1">
        <Link to={back.to} className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          {back.label}
        </Link>
        {career && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="min-w-0 text-3xl wrap-anywhere">{career.company}</h1>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setOpened({ type: 'COPY' })}>
                  <Copy aria-hidden="true" />
                  복사
                </Button>
                <Button type="button" variant="outline" onClick={() => setOpened({ type: 'CAREER' })}>
                  수정
                </Button>
              </div>
            </div>
            <p className="wrap-anywhere">
              {processEmploymentText(career)}, {career.role}
              <span className="block text-sm text-muted-foreground">
                {processCareerPeriod(career)} ({processMonthsText(career.months)})
              </span>
            </p>
          </>
        )}
      </div>
      <LoadState name="경력을" isLoaded={!!data} isFailed={isFailed} onRetry={processLoad} />
      {data && !career && <p>삭제했거나 없는 경력이에요. 경력으로 돌아가 다른 곳을 골라 주세요.</p>}
      {career && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>맡은 프로젝트</CardTitle>
              <Button type="button" variant="outline" aria-label="맡은 프로젝트 추가" onClick={() => setOpened({ type: 'WORK' })}>
                추가
              </Button>
            </CardHeader>
            <CardContent>
              {!career.works.length && (
                <p className="text-muted-foreground">
                  맡은 프로젝트를 추가해 보세요. 목표의 프로젝트와 같은 것이라 할 일과 진행률도 함께 볼 수 있어요.
                </p>
              )}
              {career.works.length > 0 && (
                <ul className={`${LIST_CLASS} -mb-4`}>
                  {career.works.map((work) => (
                    <li key={work.id} className="grid gap-3 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/goals/${work.id}`}
                            state={{ back: { to: `/career/${career.id}`, label: career.company } }}
                            onClick={() => scrollTo(0, 0)}
                            className="-my-2 inline-flex min-h-12 items-center text-lg font-semibold underline-offset-4 outline-ring wrap-anywhere hover:underline focus-visible:outline-3"
                          >
                            {work.title}
                            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                          </Link>
                          <p className="text-sm text-muted-foreground">
                            {processWorkPeriod(work)} ({processMonthsText(work.months)})
                          </p>
                          <p className="text-sm wrap-anywhere text-muted-foreground empty:hidden">{work.role}</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="-mr-3 size-12 text-muted-foreground"
                          aria-label={`${work.title} 수정`}
                          onClick={() => setOpened({ type: 'WORK', work })}
                        >
                          <Pencil aria-hidden="true" className="size-5" />
                        </Button>
                      </div>
                      {work.skills.length > 0 && (
                        <ul aria-label="기술" className="flex flex-wrap gap-1.5">
                          {work.skills.map((skill) => (
                            <li key={skill} className="rounded-sm bg-accent px-2 py-0.5 text-sm font-medium wrap-anywhere">
                              {skill}
                            </li>
                          ))}
                        </ul>
                      )}
                      {work.summary && <p className="wrap-anywhere whitespace-pre-line">{work.summary}</p>}
                      {[
                        { label: '주요 업무', lines: processLines(work.duties) },
                        { label: '주요 성과', lines: processLines(work.results) },
                      ].map(
                        ({ label, lines }) =>
                          lines.length > 0 && (
                            <div key={label}>
                              <h3 className="font-semibold">{label}</h3>
                              <ul className="list-disc pl-5">
                                {lines.map((line, index) => (
                                  <li key={index} className="wrap-anywhere">
                                    {line}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ),
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>한 일</CardTitle>
              <Button type="button" onClick={() => setOpened({ type: 'LOG' })}>
                한 일 남기기
              </Button>
            </CardHeader>
            <CardContent>
              {!career.logs.length && (
                <p className="text-muted-foreground">
                  오류를 고치거나 속도를 줄인 것처럼, 나중에 이력서에 쓸 만한 일을 한 줄로 남겨 보세요.
                </p>
              )}
              {career.logs.length > 0 && (
                <ul className={`${LIST_CLASS} -mb-4`}>
                  {career.logs.map((log) => {
                    const work = career.works.find((item) => item.id === log.workId);
                    const day = `${log.date.startsWith(thisYear) ? '' : `${log.date.slice(0, 4)}년 `}${processDateText(log.date)}`;
                    return (
                      <li key={log.id}>
                        <button
                          type="button"
                          onClick={() => setOpened({ type: 'LOG', log })}
                          className="flex w-full items-center gap-3 py-3.5 pr-3 pl-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                        >
                          <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                            <strong className="block text-base font-semibold">{log.title}</strong>
                            <span className="block text-muted-foreground">{work ? `${day}, ${work.title}` : day}</span>
                            {log.result ? (
                              <span className="line-clamp-2">결과: {log.result}</span>
                            ) : (
                              <span className="block text-p2">결과를 아직 쓰지 않았어요.</span>
                            )}
                            {log.isInResume && (
                              <span className="flex items-center gap-1 font-semibold text-primary">
                                <Check aria-hidden="true" className="size-4" />
                                이력서에 넣음
                              </span>
                            )}
                          </span>
                          <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      {career && opened?.type === 'CAREER' && (
        <CareerDialog
          career={career}
          onClose={() => setOpened(null)}
          onSaved={() => handleSaved('바꾼 내용을 저장했어요.')}
          onDeleted={() => navigate('/career', { replace: true })}
        />
      )}
      {career && opened?.type === 'WORK' && (
        <WorkDialog
          career={career}
          work={opened.work}
          skillNames={data!.skills.map(({ name }) => name)}
          onClose={() => setOpened(null)}
          onSaved={handleSaved}
        />
      )}
      {career && opened?.type === 'LOG' && (
        <CareerLogDialog
          careers={data!.careers}
          careerId={career.id}
          log={opened.log}
          onClose={() => setOpened(null)}
          onSaved={handleSaved}
        />
      )}
      {career && opened?.type === 'COPY' && (
        <CareerCopyDialog
          data={data!}
          careerId={career.id}
          onClose={() => setOpened(null)}
          onCopied={() => {
            setOpened(null);
            setNotice({ text: '복사했어요. 노션에 붙여 넣으세요.' });
          }}
        />
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
