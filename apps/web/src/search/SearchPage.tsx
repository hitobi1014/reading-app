import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { BookCover } from '@/books/BookCover';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { processPlainText } from '@/components/markdown';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Study } from '@/studies/study';
import { StudyCover } from '@/studies/StudyCover';
import { processVibrate } from '@/vibration';
import { LoadState } from '@/tasks/LoadState';
import { Notice, type NoticeContent } from '@/tasks/Notice';
import { processSendDone, type Task } from '@/tasks/task';
import { TaskList } from '@/tasks/TaskList';

type Results = {
  tasks: Task[];
  goals: { id: string; title: string }[];
  habits: { id: string; title: string }[];
  /** 메모에 있는 말로 찾았으면 그 메모도 온다. 전에 배포한 API에는 없다 */
  studies?: (Pick<Study, 'id' | 'title' | 'author' | 'type' | 'coverUrl'> & { memo: string | null })[];
  /** 회사, 맡은 프로젝트, 한 일. 전에 배포한 API에는 없다 */
  careers?: { id: string; careerId: string; title: string; detail: string }[];
  books: { id: string; title: string; author: string | null; coverUrl: string | null }[];
  notes: { id: string; content: string; book: { id: string; title: string } }[];
};

const TYPING_MS = 300;
/** 서버가 종류마다 보내는 최대 수 */
const MAX_COUNT = 20;

export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  // 결과를 보고 돌아와도 찾던 말이 남도록 주소에 둔다
  const query = params.get('q') ?? '';
  const [text, setText] = useState(query);
  const [results, setResults] = useState<Results | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = query ? await fetch(`/api/search?q=${encodeURIComponent(query)}`).catch(() => null) : null;
    const loaded: Results | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsFailed(!!query && !loaded);
    setResults(loaded);
  };

  useEffect(() => {
    void processLoad();
  }, [query]);

  useEffect(() => {
    const next = text.trim();
    if (next === query) return;
    // 글자마다 찾지 않고 잠깐 멈췄을 때 찾는다
    const timer = setTimeout(() => setParams(next ? { q: next } : {}, { replace: true }), TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const handleCheck = async (task: Task, isDone: boolean) => {
    if (isDone) processVibrate('check');
    const doneAt = isDone ? (task.doneAt ?? new Date().toISOString()) : null;
    setResults(
      (current) =>
        current && { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, doneAt } : item)) },
    );
    setNotice({
      text: isDone ? `‘${task.title}’ 끝냈어요.` : `‘${task.title}’ 완료를 취소했어요.`,
      onUndo: () => handleCheck(task, !isDone),
    });
    const response = await processSendDone(task, doneAt);
    if (response?.ok) return;
    setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    void processLoad();
  };

  const back = { to: `/search?q=${encodeURIComponent(query)}`, label: '검색' };
  const processLinks = (items: { id: string; to: string; content: ReactNode; preview?: object }[]) => (
    <ul className={`${LIST_CLASS} -mb-4`}>
      {items.map(({ id, to, content, preview }) => (
        <li key={id}>
          <PageLink
            to={to}
            state={{ back, preview }}
            className="flex min-h-14 items-center gap-3 px-4 py-2 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
          >
            {content}
            <ChevronRight aria-hidden="true" className="ml-auto shrink-0 text-muted-foreground" />
          </PageLink>
        </li>
      ))}
    </ul>
  );

  const sections = results
    ? [
        {
          title: '할 일',
          count: results.tasks.length,
          content: (
            <div className="-mb-4">
              <TaskList
                tasks={results.tasks}
                hasDate
                isStill
                onCheck={handleCheck}
                onSaved={(saved) => {
                  setNotice({ text: saved });
                  void processLoad();
                }}
              />
            </div>
          ),
        },
        {
          title: '목표와 습관',
          count: results.goals.length + results.habits.length,
          content: processLinks(
            [
              ...results.goals.map(({ id, title }) => ({ id, to: `/goals/${id}`, content: title })),
              ...results.habits.map(({ id, title }) => ({ id, to: `/habits/${id}`, content: title })),
            ].map((item) => ({ ...item, content: <span className="min-w-0 wrap-anywhere">{item.content}</span> })),
          ),
        },
        {
          title: '공부',
          count: results.studies?.length ?? 0,
          content: processLinks(
            (results.studies ?? []).map((study) => ({
              id: study.id,
              to: `/studies/${study.id}`,
              preview: study,
              content: (
                <>
                  <StudyCover study={study} />
                  <span className="min-w-0 wrap-anywhere">
                    {study.title}
                    <span className="block text-sm text-muted-foreground empty:hidden">{study.author}</span>
                    {study.memo && (
                      <span className="line-clamp-3 text-sm whitespace-pre-wrap text-muted-foreground">{processPlainText(study.memo)}</span>
                    )}
                  </span>
                </>
              ),
            })),
          ),
        },
        {
          title: '경력',
          count: results.careers?.length ?? 0,
          content: processLinks(
            (results.careers ?? []).map(({ id, careerId, title, detail }) => ({
              id,
              to: `/career/${careerId}`,
              content: (
                <span className="min-w-0 wrap-anywhere">
                  {title}
                  <span className="block text-sm text-muted-foreground">{detail}</span>
                </span>
              ),
            })),
          ),
        },
        {
          title: '책',
          count: results.books.length,
          content: processLinks(
            results.books.map(({ id, title, author, coverUrl }) => ({
              id,
              to: `/library/${id}`,
              preview: { title, coverUrl },
              content: (
                <>
                  <BookCover title={title} coverUrl={coverUrl} className="w-10" />
                  <span className="min-w-0 wrap-anywhere">
                    {title}
                    <span className="block text-sm text-muted-foreground empty:hidden">{author}</span>
                  </span>
                </>
              ),
            })),
          ),
        },
        {
          title: '독서 메모',
          count: results.notes.length,
          content: processLinks(
            results.notes.map(({ id, content, book }) => ({
              id,
              to: `/library/${book.id}`,
              content: (
                <span className="min-w-0 wrap-anywhere">
                  <span className="line-clamp-3 whitespace-pre-wrap">{processPlainText(content)}</span>
                  <span className="block text-sm text-muted-foreground">{book.title}</span>
                </span>
              ),
            })),
          ),
        },
      ].filter(({ count }) => count > 0)
    : [];

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div>
        {/* PC에서는 왼쪽 메뉴로 바로 들어온다 */}
        <Link to="/" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground md:hidden">
          <ChevronLeft aria-hidden="true" />
          오늘
        </Link>
        <h1 className="text-3xl">검색</h1>
      </div>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted-foreground" />
        <Input
          type="search"
          autoFocus={!query}
          aria-label="할 일, 목표, 공부, 경력, 책에서 찾기"
          placeholder="할 일, 목표, 공부, 경력, 책에서 찾기"
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="pl-10"
        />
      </div>
      {!query && <p className="text-muted-foreground">끝낸 할 일과 다 읽은 책도 찾을 수 있어요. 태그는 #을 붙여 써 보세요. ‘ㅇㅎ’처럼 초성만 써도 돼요.</p>}
      {query && <LoadState name="검색 결과를" isLoaded={!!results} isFailed={isFailed} onRetry={processLoad} />}
      <p role="status" className="text-muted-foreground empty:hidden">
        {results && !sections.length && `‘${query}’에 맞는 기록이 없어요. 더 짧은 말로 찾아 보세요.`}
      </p>
      {sections.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {sections.map(({ title, count, content }) => (
            <Card key={title}>
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                {count >= MAX_COUNT && <span className="text-sm text-muted-foreground">최근 것부터 {MAX_COUNT}개</span>}
              </CardHeader>
              <CardContent>{content}</CardContent>
            </Card>
          ))}
        </div>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
};
