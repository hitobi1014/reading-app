import { type FormEvent, useRef, useState } from 'react';
import { ChevronLeft, Settings } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { OPTION_CLASS } from '@/components/option';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type Book, BOOK_FORMATS, processBookRequest, type SearchItem } from './book';
import { BookCover } from './BookCover';
import { BookDialog } from './BookDialog';
import { DefaultFormatSheet } from './DefaultFormatSheet';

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
  const [query, setQuery] = useState('');
  const [type, setType] = useState(processSearchType(defaultFormat));
  /** 필수 칸을 비운 채 검색을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [message, setMessage] = useState('');
  /** 등록할 책. 직접 입력이면 item이 없다 */
  const [adding, setAdding] = useState<{ item?: SearchItem; format: Book['format'] } | null>(null);
  const [isSetting, setIsSetting] = useState(false);
  const lastRequest = useRef(0);
  const isQueryMissing = isTried && !query.trim();

  const processSearch = async (searchType: string) => {
    if (!query.trim()) return;
    // 종류를 빠르게 바꿔도 마지막 검색의 결과만 보여 준다
    const request = ++lastRequest.current;
    setIsSearching(true);
    setMessage('');
    const response = await processBookRequest('GET', `/search?${new URLSearchParams({ q: query.trim(), type: searchType })}`);
    const found: SearchItem[] | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setItems(found);
    setIsSearching(false);
    if (found) return;
    setMessage(
      response?.status === 503
        ? '아직 책 검색을 쓸 수 없어요. 직접 입력으로 추가해 주세요.'
        : '책을 검색하지 못했어요. 잠시 뒤 다시 검색하거나 직접 입력해 주세요.',
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    // 폰의 키보드가 결과를 가리지 않게 닫는다
    (document.activeElement as HTMLElement | null)?.blur();
    void processSearch(type);
  };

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
      <form role="search" onSubmit={handleSubmit} className="grid gap-2">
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
          <ul className={LIST_CLASS}>
            {items.map((item, index) => {
              const detail = [
                item.publisher,
                item.publishedOn && `${item.publishedOn.slice(0, 4)}년`,
                item.total && `${item.total}쪽`,
              ];
              const content = (
                <>
                  <BookCover title={item.title} coverUrl={item.coverUrl} className="w-14" />
                  <span className="grid min-w-0 flex-1 content-center gap-0.5">
                    <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere">{item.title}</span>
                    <span className="truncate text-sm">{item.author}</span>
                    <span className="truncate text-sm text-muted-foreground">{detail.filter(Boolean).join(', ')}</span>
                  </span>
                  <span
                    className={`shrink-0 self-center text-sm ${item.bookId ? 'text-muted-foreground' : 'font-semibold text-primary'}`}
                  >
                    {item.bookId ? '서재에 있음' : '추가'}
                  </span>
                </>
              );
              const className = 'flex w-full gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3';
              return (
                <li key={index}>
                  {item.bookId ? (
                    <Link to={`/library/${item.bookId}`} onClick={() => scrollTo(0, 0)} className={className}>
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAdding({ item, format: type === 'EBOOK' ? 'EBOOK' : 'PAPER' })}
                      className={className}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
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
