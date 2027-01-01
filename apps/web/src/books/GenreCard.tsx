import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { type BookListItem, GENRE_OPTIONS, type GenreOption, processGenreCounts } from './book';

type Props = {
  /** 완독한 책 */
  books: BookListItem[];
  /** 골라서 보는 장르. 모두 보면 null */
  genre: GenreOption | null;
  onPick: (genre: GenreOption | null) => void;
};

/** 폰에서 펼치기 전에 보이는 장르의 수 */
const SHOWN_COUNT = 4;

const ROW_CLASS =
  'min-h-12 w-full items-center gap-3 px-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3';

/** 완독한 책을 장르별로 센 막대. 누르면 그 장르의 책만 본다. 폰에서는 고른 뒤 한 줄로 접히고 PC에서는 늘 보인다 */
export const GenreCard = ({ books, genre, onPick }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const counts = processGenreCounts(books);
  const max = Math.max(...counts.map(({ count }) => count));
  const hiddenCount = counts.length - SHOWN_COUNT;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      {genre && (
        <div className="flex items-center justify-between gap-3 py-3 pr-3 pl-4 lg:hidden">
          <h2 className="text-lg leading-snug">
            {GENRE_OPTIONS.find(({ value }) => value === genre)!.label}{' '}
            <span className="text-base font-normal text-muted-foreground tabular-nums">
              {counts.find(({ value }) => value === genre)?.count ?? 0}권
            </span>
          </h2>
          <Button type="button" variant="outline" className="px-3.5" onClick={() => onPick(null)}>
            모든 장르 보기
          </Button>
        </div>
      )}
      <div className={genre ? 'hidden lg:block' : ''}>
        <CardTitle className="px-4 pt-4 pb-1">장르별로 보기</CardTitle>
        <ul className="pb-1">
          {counts.map(({ value, label, count }, index) => (
            <li key={value}>
              <button
                type="button"
                aria-pressed={genre === value}
                onClick={() => onPick(genre === value ? null : value)}
                className={`${ROW_CLASS} aria-pressed:bg-accent aria-pressed:font-semibold ${index < SHOWN_COUNT || isOpen ? 'flex' : 'hidden lg:flex'}`}
              >
                <span className="w-29 shrink-0">{label}</span>
                <span aria-hidden="true" className="h-3 flex-1">
                  <span
                    className={`block h-full rounded-sm ${value === 'NONE' ? 'bg-muted-foreground' : 'bg-primary'}`}
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </span>
                <span className="w-11 shrink-0 text-right font-semibold tabular-nums">{count}권</span>
              </button>
            </li>
          ))}
        </ul>
        {hiddenCount > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
            className={`${ROW_CLASS} flex justify-between border-t text-muted-foreground lg:hidden`}
          >
            {isOpen ? '많이 읽은 장르만 보기' : `장르 ${hiddenCount}개 더 보기`}
            <ChevronDown aria-hidden="true" className={`size-5 transition-[rotate] ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        )}
        {genre && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className={`${ROW_CLASS} flex border-t text-muted-foreground`}
          >
            모든 장르 보기
          </button>
        )}
      </div>
    </Card>
  );
};
