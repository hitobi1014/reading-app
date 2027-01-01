import { Link } from 'react-router';
import type { GenreOption } from '@/books/book';
import { BookCover } from '@/books/BookCover';
import { useBooks } from '@/books/useBooks';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { processLongDate } from '@/goals/goal';
import { LoadState } from '@/tasks/LoadState';

type Props = { genre: { value: GenreOption; label: string }; onClose: () => void };

/** 통계에서 고른 장르로 완독한 책. 최근에 완독한 책이 앞이다 */
export const GenreBooksSheet = ({ genre: { value, label }, onClose }: Props) => {
  const { books, isFailed, processLoad } = useBooks();
  const shown = books
    ?.filter(({ status, genre }) => status === 'FINISHED' && (genre ?? 'NONE') === value)
    .sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined} className="grid-cols-1">
        <SheetTitle>
          {label} {shown && <span className="text-base font-normal text-muted-foreground tabular-nums">{shown.length}권</span>}
        </SheetTitle>
        <LoadState name="책을" isLoaded={!!books} isFailed={isFailed} onRetry={processLoad} />
        {shown && (
          <ul className={`${LIST_CLASS} max-h-[60dvh] overflow-y-auto`}>
            {shown.map(({ id, title, author, coverUrl, round, finishedOn, rating }) => (
              <li key={id}>
                <PageLink
                  to={`/library/${id}`}
                  state={{ back: { to: `/library/stats?genre=${value}`, label: '통계' }, preview: { title, coverUrl } }}
                  className="flex items-center gap-3 px-4 py-2.5 outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                >
                  <BookCover title={title} coverUrl={coverUrl} className="w-10" />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere">
                      {title}
                      {round > 1 && ` ${round}회차`}
                    </span>
                    {author && <span className="truncate text-sm text-muted-foreground">{author}</span>}
                    <span className="flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                      {processLongDate(finishedOn!)} 완독
                      {rating && (
                        <span className="flex items-center gap-1">
                          <span aria-hidden="true" className="size-3.5 rounded-full border border-moon-line bg-moon" />
                          <span className="sr-only">별점 </span>
                          {rating}점
                        </span>
                      )}
                    </span>
                  </span>
                </PageLink>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            닫기
          </Button>
          <Button asChild>
            <Link to={`/library?status=FINISHED&genre=${value}`} onClick={() => scrollTo(0, 0)}>
              책장에서 보기
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};
