import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { SearchItem } from '@/books/book';
import { BookSearchList } from '@/books/BookSearchList';
import { useBookSearch } from '@/books/useBookSearch';
import { FieldError } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Study } from './study';
import { StudyDialog } from './StudyDialog';
import { StudyForm } from './StudyForm';
import { StudyTypePicker } from './StudyTypePicker';
import { useStudies } from './useStudies';

export const StudyAddPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // 예정 목록에서 왔으면 예정으로 추가하고, 그 목록으로 돌아간다
  const isPlanned = params.get('status') === 'PLANNED';
  const backTo = isPlanned ? '/studies?status=PLANNED' : '/studies';
  const [type, setType] = useState<Study['type']>('TEXTBOOK');
  const { query, setQuery, isQueryMissing, isSearching, items, message, handleSubmit } = useBookSearch();
  const { studies } = useStudies();
  /** 등록할 교재. 직접 입력이면 item이 없다 */
  const [adding, setAdding] = useState<{ item?: SearchItem } | null>(null);

  const handleSaved = (id: string) => {
    scrollTo(0, 0);
    void navigate(`/studies/${id}`, { replace: true });
  };

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-5 py-6">
      <div>
        <Link to={backTo} className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          공부
        </Link>
        <h1 className="text-3xl">공부 추가</h1>
      </div>
      <StudyTypePicker type={type} onChange={setType} />
      {type === 'TEXTBOOK' ? (
        <>
          <form role="search" onSubmit={(event) => handleSubmit(event, 'BOOK')} className="grid gap-2">
            <div className="flex gap-2">
              <Input
                type="search"
                enterKeyHint="search"
                aria-label="교재 제목이나 ISBN"
                aria-invalid={isQueryMissing || undefined}
                aria-describedby="study-query-error"
                placeholder="교재 제목이나 ISBN"
                autoComplete="off"
                maxLength={100}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <Button type="submit" disabled={isSearching}>
                검색
              </Button>
            </div>
            <FieldError id="study-query-error" text={isQueryMissing && '교재 제목이나 ISBN을 입력해 주세요.'} />
          </form>
          <p role="status" className="text-muted-foreground empty:hidden">
            {isSearching && '교재를 찾는 중이에요'}
            {!isSearching &&
              items?.length === 0 &&
              '찾은 교재가 없어요. 제목을 짧게 줄여 다시 검색하거나 직접 입력해 주세요.'}
          </p>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          {!isSearching && !!items?.length && (
            <>
              <BookSearchList
                items={items}
                savedText="공부에 있음"
                processPath={({ isbn13 }) => {
                  const saved = isbn13 && studies?.find((study) => study.isbn13 === isbn13);
                  return saved ? `/studies/${saved.id}` : null;
                }}
                onPick={(item) => setAdding({ item })}
              />
              <p className="text-sm text-muted-foreground">책 정보 제공: YES24</p>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-4">
            <p className="text-muted-foreground">찾는 교재가 없나요?</p>
            <Button type="button" variant="outline" onClick={() => setAdding({})}>
              직접 입력
            </Button>
          </div>
        </>
      ) : (
        <StudyForm type={type} isPlanned={isPlanned} onCancel={() => navigate(backTo)} onSaved={handleSaved} />
      )}
      {adding && (
        <StudyDialog
          item={adding.item}
          defaultTitle={query.trim()}
          isPlanned={isPlanned}
          onClose={() => setAdding(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};
