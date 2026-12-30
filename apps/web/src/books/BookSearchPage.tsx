import { useState } from 'react';
import { ChevronLeft, Settings } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { FieldError } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type Book, BOOK_FORMATS, type SearchItem } from './book';
import { BookDialog } from './BookDialog';
import { BookSearchList } from './BookSearchList';
import { DefaultFormatSheet } from './DefaultFormatSheet';
import { useBookSearch } from './useBookSearch';

const SEARCH_TYPES = [
  { value: 'BOOK', label: '종이책' },
  { value: 'FOREIGN', label: '외국 도서' },
  { value: 'EBOOK', label: '전자책' },
];

// 오디오북과 웹소설은 YES24에 따로 찾는 종류가 없다
const processSearchType = (format: Book['format']) => (format === 'EBOOK' ? 'EBOOK' : 'BOOK');

type Props = {
  /** 주로 읽는 책 종류 */
  defaultFormat: Book['format'];
  onDefaultFormatChange: (format: Book['format']) => void;
};

export const BookSearchPage = ({ defaultFormat, onDefaultFormatChange }: Props) => {
  const navigate = useNavigate();
  const { query, setQuery, isQueryMissing, isSearching, items, message, processSearch, handleSubmit } = useBookSearch();
  const [type, setType] = useState(processSearchType(defaultFormat));
  /** 등록할 책. 직접 입력이면 item이 없다 */
  const [adding, setAdding] = useState<{ item?: SearchItem; format: Book['format'] } | null>(null);
  const [isSetting, setIsSetting] = useState(false);

  const handleType = (value: string) => {
    setType(value);
    if (items || message) void processSearch(value);
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-4 px-5 py-6">
      <div>
        <Link to="/library" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          서재
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl">책 추가</h1>
          <button
            type="button"
            onClick={() => setIsSetting(true)}
            className="flex min-h-12 items-center gap-1.5 rounded-md px-2 text-muted-foreground outline-ring hover:bg-accent focus-visible:outline-3"
          >
            <Settings aria-hidden="true" className="size-5" />
            기본: {BOOK_FORMATS.find(({ value }) => value === defaultFormat)!.label}
          </button>
        </div>
      </div>
      <form role="search" onSubmit={(event) => handleSubmit(event, type)} className="grid gap-2">
        <fieldset className="grid grid-cols-3 gap-1">
          <legend className="sr-only">찾을 책의 종류</legend>
          {SEARCH_TYPES.map(({ value, label }) => (
            <label key={value} className={OPTION_CLASS}>
              <input
                type="radio"
                name="search-type"
                className="sr-only"
                checked={type === value}
                onChange={() => handleType(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-2">
          <Input
            type="search"
            enterKeyHint="search"
            aria-label="책 제목이나 ISBN"
            aria-invalid={isQueryMissing || undefined}
            aria-describedby="book-query-error"
            placeholder="책 제목이나 ISBN"
            autoComplete="off"
            autoFocus
            maxLength={100}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit" disabled={isSearching}>
            검색
          </Button>
        </div>
        <FieldError id="book-query-error" text={isQueryMissing && '책 제목이나 ISBN을 입력해 주세요.'} />
      </form>
      <p role="status" className="text-muted-foreground empty:hidden">
        {isSearching && '책을 찾는 중이에요'}
        {!isSearching && items?.length === 0 && '찾은 책이 없어요. 제목을 짧게 줄여 다시 검색하거나 직접 입력해 주세요.'}
      </p>
      <p role="alert" className="text-destructive empty:hidden">
        {message}
      </p>
      {!isSearching && !!items?.length && (
        <>
          <BookSearchList
            items={items}
            savedText="서재에 있음"
            processPath={({ bookId }) => (bookId ? `/library/${bookId}` : null)}
            onPick={(item) => setAdding({ item, format: type === 'EBOOK' ? 'EBOOK' : 'PAPER' })}
          />
          <p className="text-sm text-muted-foreground">책 정보 제공: YES24</p>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-4">
        <p className="text-muted-foreground">오디오북과 웹소설은 직접 입력해 주세요.</p>
        <Button type="button" variant="outline" onClick={() => setAdding({ format: defaultFormat })}>
          직접 입력
        </Button>
      </div>
      {isSetting && (
        <DefaultFormatSheet
          format={defaultFormat}
          onClose={() => setIsSetting(false)}
          onSaved={(format) => {
            setIsSetting(false);
            onDefaultFormatChange(format);
            handleType(processSearchType(format));
          }}
        />
      )}
      {adding && (
        <BookDialog
          item={adding.item}
          defaultTitle={query.trim()}
          defaultFormat={adding.format}
          onClose={() => setAdding(null)}
          onSaved={(id) => {
            scrollTo(0, 0);
            void navigate(`/library/${id}`, { replace: true });
          }}
        />
      )}
    </div>
  );
};
