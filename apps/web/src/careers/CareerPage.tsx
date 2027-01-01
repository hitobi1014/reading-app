import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Copy, Pencil, Sparkles } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Fold } from '@/components/Fold';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processCareerPeriod, processEmploymentText, processMonthsText } from './career';
import { CareerCopyDialog } from './CareerCopyDialog';
import { CareerDialog } from './CareerDialog';
import { CareerLogDialog } from './CareerLogDialog';
import { useCareers } from './useCareers';

export const CareerPage = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, isFailed, processLoad } = useCareers();
  const [opened, setOpened] = useState<'CAREER' | 'LOG' | 'COPY' | null>(null);
  const [skill, setSkill] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const careers = data?.careers ?? [];
  const maxMonths = Math.max(1, ...(data?.skills ?? []).map(({ months }) => months));

  // Ctrl+K에서 ‘회사에서 한 일 남기기’를 고르면 창을 연 채로 들어온다. 경력이 없으면 추가부터 한다
  useEffect(() => {
    if (!data || params.get('add') !== 'log') return;
    setOpened(data.careers.length ? 'LOG' : 'CAREER');
    setParams({}, { replace: true });
  }, [data, params]);

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/goals" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          목표
        </Link>
        <h1 className="text-3xl">경력</h1>
      </div>
      <LoadState name="경력을" isLoaded={!!data} isFailed={isFailed} onRetry={processLoad} />
      {data && !careers.length && (
        <Card className="max-w-2xl">
          <CardContent>
            <h2 className="text-lg font-semibold">다닌 곳을 추가해 보세요</h2>
            <p>
              회사에서 한 일을 그때그때 한 줄로 남겨 두면, 이력서를 쓸 때 바로 꺼내 쓸 수 있어요. 총 경력도 대신 계산해
              드려요.
            </p>
            <Button type="button" onClick={() => setOpened('CAREER')}>
              경력 추가
            </Button>
          </CardContent>
        </Card>
      )}
      {data && careers.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Card className="lg:col-start-2">
            <CardContent>
              <div>
                <h2 className="text-sm font-normal text-muted-foreground">총 경력</h2>
                <p className="text-4xl font-bold">{processMonthsText(data.months)}</p>
                <p className="text-sm text-muted-foreground">겹친 기간은 한 번만 세고, 재직 중이면 오늘까지 세요.</p>
              </div>
              <Button type="button" onClick={() => setOpened('LOG')}>
                <Pencil aria-hidden="true" />한 일 남기기
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" className="px-2 has-[>svg]:px-2" onClick={() => setOpened('COPY')}>
                  <Copy aria-hidden="true" />
                  이력서용 복사
                </Button>
                <Button asChild variant="outline" className="px-2 has-[>svg]:px-2">
                  <Link to="/career/prompt" onClick={() => scrollTo(0, 0)}>
                    <Sparkles aria-hidden="true" />
                    AI 프롬프트
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <CardHeader>
              <CardTitle>다닌 곳</CardTitle>
              <Button type="button" variant="outline" onClick={() => setOpened('CAREER')}>
                경력 추가
              </Button>
            </CardHeader>
            <CardContent>
              <ul className={`${LIST_CLASS} -mb-4`}>
                {careers.map((career) => (
                  <li key={career.id}>
                    <Link
                      to={`/career/${career.id}`}
                      onClick={() => scrollTo(0, 0)}
                      className="flex items-center gap-3 py-3.5 pr-3 pl-4 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2">
                          <strong className="min-w-0 text-lg font-semibold wrap-anywhere">{career.company}</strong>
                          {!career.endOn && (
                            <span className="rounded-sm bg-accent px-2 py-0.5 text-sm font-semibold text-primary">재직 중</span>
                          )}
                        </span>
                        <span className="block wrap-anywhere">
                          {processEmploymentText(career)}, {career.role}
                        </span>
                        <span className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
                          <span>{processCareerPeriod(career)}</span>
                          <span>{processMonthsText(career.months)}</span>
                        </span>
                        {career.works.length > 0 && (
                          <span className="mt-1 grid gap-0.5 pl-3 text-sm text-muted-foreground">
                            {career.works.map(({ id, title }) => (
                              <span key={id} className="wrap-anywhere">
                                {title}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {data.skills.length > 0 && (
            <Card className="lg:col-start-2">
              <CardHeader>
                <CardTitle>기술별 사용 기간</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="-mx-4 -mb-2">
                  {data.skills.map(({ name, months }) => {
                    const isOpen = skill === name;
                    return (
                      <li key={name}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setSkill(isOpen ? null : name)}
                          className="grid min-h-12 w-full grid-cols-[minmax(0,6rem)_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                        >
                          <span className="font-medium wrap-anywhere">{name}</span>
                          <span aria-hidden="true" className="h-2 overflow-hidden rounded-sm bg-muted">
                            <span className="block h-full bg-primary" style={{ width: `${(months / maxMonths) * 100}%` }} />
                          </span>
                          <span className="min-w-20 text-right text-sm">{processMonthsText(months)}</span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`size-4 text-muted-foreground transition-[rotate] ${isOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                        <Fold isOpen={isOpen}>
                          <ul className="grid pb-2 pl-4">
                            {careers.flatMap((career) =>
                              career.works
                                .filter(({ skills }) => skills.some((item) => item.toLowerCase() === name.toLowerCase()))
                                .map((work) => (
                                  <li key={work.id}>
                                    <Link
                                      to={`/career/${career.id}`}
                                      onClick={() => scrollTo(0, 0)}
                                      className="flex min-h-12 items-center justify-between gap-3 border-l-2 px-3 text-sm outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                                    >
                                      <span className="min-w-0 wrap-anywhere">
                                        {work.title} <span className="text-muted-foreground">{career.company}</span>
                                      </span>
                                      <span className="shrink-0 text-muted-foreground">{processMonthsText(work.months)}</span>
                                    </Link>
                                  </li>
                                )),
                            )}
                          </ul>
                        </Fold>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {opened === 'CAREER' && <CareerDialog onClose={() => setOpened(null)} onSaved={(id) => navigate(`/career/${id}`)} />}
      {opened === 'LOG' && (
        <CareerLogDialog
          careers={careers}
          onClose={() => setOpened(null)}
          onSaved={(text) => {
            setOpened(null);
            setNotice({ text });
            void processLoad();
          }}
        />
      )}
      {opened === 'COPY' && (
        <CareerCopyDialog
          data={data!}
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
