import { useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { FindResults } from './FindResults';
import { PlanFindInput } from './PlanFindInput';
import { useTypedQuery } from './useTypedQuery';

export const PlanFindPage = () => {
  const [params, setParams] = useSearchParams();
  const { text, setText, query } = useTypedQuery(params.get('q') ?? '');

  // 그날을 보고 돌아와도 찾던 말이 남도록 주소에 둔다
  useEffect(() => {
    if (query !== (params.get('q') ?? '')) setParams(query ? { q: query } : {}, { replace: true });
  }, [query]);

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
      <div>
        <Link to="/plan/calendar" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          캘린더
        </Link>
        <h1 className="text-3xl">플랜에서 찾기</h1>
      </div>
      <PlanFindInput autoFocus={!query} value={text} onChange={(event) => setText(event.target.value)} />
      {query ? (
        <div className="overflow-hidden rounded-lg border bg-card">
          <FindResults query={query} onPick={() => scrollTo(0, 0)} />
        </div>
      ) : (
        <p className="text-muted-foreground">
          언제였는지, 언제인지 찾아요. ‘병원’이나 ‘ㅂㅇ’처럼 쓰거나, ‘3월 2일’, ‘다음 주 금요일’처럼 날짜를 써 보세요.
        </p>
      )}
    </div>
  );
};
