import { useLayoutEffect, useRef } from 'react';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { EASE_IN_OUT, processIsCalm } from '@/components/motion';
import type { BookListItem } from './book';
import { BookCover } from './BookCover';
import { Moons } from './Moons';

type Props = {
  book: BookListItem;
  year: number;
  /** 방금 골랐으면 책장의 책등이 표지가 되어 올라온다 */
  isJustPicked: boolean;
};

export const BestBookCard = ({ book, year, isJustPicked }: Props) => {
  const cover = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const spine = document.querySelector(`[data-spine="${book.id}"]`);
    if (!isJustPicked || !spine || processIsCalm()) return;
    const from = spine.getBoundingClientRect();
    const to = cover.current!.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    const motion = cover.current!.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${from.height / to.height}) perspective(600px) rotateY(80deg)` },
        { transform: 'perspective(600px)' },
      ],
      // 고르는 창이 내려간 뒤에 움직인다
      { delay: 200, duration: 300, easing: EASE_IN_OUT, fill: 'backwards' },
    );
    return () => motion.cancel();
  }, []);

  return (
    <div className={`${LIST_CLASS} max-w-xl`}>
      <PageLink
        to={`/library/${book.id}`}
        state={{ preview: book }}
        className="flex items-center gap-4 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
      >
        <span ref={cover} className="relative z-10 shrink-0">
          <BookCover title={book.title} coverUrl={book.coverUrl} className="block w-16" />
        </span>
        <span className="grid min-w-0 gap-1">
          <span className="text-sm text-muted-foreground">{year}년의 책</span>
          <strong className="line-clamp-2 text-lg leading-snug wrap-anywhere">{book.title}</strong>
          {book.rating && (
            <span className="flex items-center gap-2">
              <span className="w-24">
                <Moons rating={book.rating} />
              </span>
              <span className="text-sm tabular-nums">{book.rating}점</span>
            </span>
          )}
          {book.shortReview && <span className="line-clamp-2 text-sm wrap-anywhere">{book.shortReview}</span>}
        </span>
      </PageLink>
    </div>
  );
};
