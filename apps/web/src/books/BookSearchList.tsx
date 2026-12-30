import { Link } from 'react-router';
import { LIST_CLASS } from '@/components/list';
import type { SearchItem } from './book';
import { BookCover } from './BookCover';

type Props = {
  items: SearchItem[];
  /** 이미 추가한 책에 붙일 말 */
  savedText: string;
  /** 이미 추가한 책이면 그 화면의 주소 */
  processPath: (item: SearchItem) => string | null;
  onPick: (item: SearchItem) => void;
};

export const BookSearchList = ({ items, savedText, processPath, onPick }: Props) => (
  <ul className={LIST_CLASS}>
    {items.map((item, index) => {
      const path = processPath(item);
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
          <span className={`shrink-0 self-center text-sm ${path ? 'text-muted-foreground' : 'font-semibold text-primary'}`}>
            {path ? savedText : '추가'}
          </span>
        </>
      );
      const className = 'flex w-full gap-3 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3';
      return (
        <li key={index}>
          {path ? (
            <Link to={path} onClick={() => scrollTo(0, 0)} className={className}>
              {content}
            </Link>
          ) : (
            <button type="button" onClick={() => onPick(item)} className={className}>
              {content}
            </button>
          )}
        </li>
      );
    })}
  </ul>
);
