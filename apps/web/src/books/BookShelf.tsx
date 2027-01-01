import { useState } from 'react';
import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { BestBookSheet } from './BestBookSheet';
import type { BookListItem } from './book';
import { BookCover } from './BookCover';
import { BookSpine } from './BookSpine';
import { Moons } from './Moons';

type Props = {
  /** 완독한 책. 최근에 완독한 것부터 받아 그대로 꽂는다 */
  books: BookListItem[];
  /** 올해의 책을 바꾼 뒤에 부른다. 새로 불러오고 결과를 알려야 한다. 장르로 걸러 일부만 볼 때는 고르지 않으므로 없다 */
  onChanged?: (text: string) => void;
};

/** 완독한 책을 해마다 선반에 나눠 꽂는다 */
export const BookShelf = ({ books, onChanged }: Props) => {
  const [pickingYear, setPickingYear] = useState<number | null>(null);
  const processYear = ({ finishedOn }: BookListItem) => Number(finishedOn!.slice(0, 4));
  const years = [...new Set(books.map(processYear))];

  return (
    <div className="grid grid-cols-1 gap-4">
      {years.map((year) => {
        const yearBooks = books.filter((book) => processYear(book) === year);
        const best = yearBooks.find(({ bestYear }) => bestYear === year);
        return (
          <section key={year} className="grid grid-cols-1 gap-3">
            <div className="flex min-h-12 items-center justify-between gap-3">
              <h2 className="text-xl">
                {year}년 <span className="text-base font-normal text-muted-foreground tabular-nums">{yearBooks.length}권</span>
              </h2>
              {onChanged && (
                <Button type="button" variant="outline" onClick={() => setPickingYear(year)}>
                  {best ? '올해의 책 바꾸기' : '올해의 책 고르기'}
                </Button>
              )}
            </div>
            {best && (
              <div className={`${LIST_CLASS} max-w-xl`}>
                <Link
                  to={`/library/${best.id}`}
                  onClick={() => scrollTo(0, 0)}
                  className="flex items-center gap-4 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <BookCover title={best.title} coverUrl={best.coverUrl} className="w-16" />
                  <span className="grid min-w-0 gap-1">
                    <span className="text-sm text-muted-foreground">{year}년의 책</span>
                    <strong className="line-clamp-2 text-lg leading-snug wrap-anywhere">{best.title}</strong>
                    {best.rating && (
                      <span className="flex items-center gap-2">
                        <span className="w-24">
                          <Moons rating={best.rating} />
                        </span>
                        <span className="text-sm tabular-nums">{best.rating}점</span>
                      </span>
                    )}
                    {best.shortReview && <span className="line-clamp-2 text-sm wrap-anywhere">{best.shortReview}</span>}
                  </span>
                </Link>
              </div>
            )}
            {/* 책이 여러 줄로 넘어가도 줄마다 선반이 이어지게 배경으로 그린다 */}
            <ul className="flex flex-wrap gap-x-0.5 bg-[repeating-linear-gradient(to_bottom,transparent_0_15rem,var(--shelf)_15rem_15.5rem,transparent_15.5rem_17rem)] px-2">
              {yearBooks.map((book) => (
                <li key={book.id} className="mb-8 h-60">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        to={`/library/${book.id}`}
                        onClick={() => scrollTo(0, 0)}
                        aria-label={book.round > 1 ? `${book.title} ${book.round}회차` : book.title}
                        className="block h-full rounded-[2px] outline-ring transition-[translate] duration-150 motion-safe:hover:-translate-y-1.5 focus-visible:relative focus-visible:outline-3 focus-visible:outline-offset-2"
                      >
                        <BookSpine {...book} />
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent>{book.title}</TooltipContent>
                  </Tooltip>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {pickingYear && onChanged && (
        <BestBookSheet
          year={pickingYear}
          books={books.filter((book) => processYear(book) === pickingYear)}
          onClose={() => setPickingYear(null)}
          onSaved={(text) => {
            setPickingYear(null);
            onChanged(text);
          }}
        />
      )}
    </div>
  );
};
