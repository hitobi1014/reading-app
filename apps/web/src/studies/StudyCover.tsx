import { MonitorPlay, Pencil } from 'lucide-react';
import { BookCover } from '@/books/BookCover';
import type { Study } from './study';

type Props = { study: Pick<Study, 'type' | 'title' | 'coverUrl'>; className?: string };

/** 교재는 표지를, 표지가 없는 강의와 기타는 아이콘을 보여 준다 */
export const StudyCover = ({ study: { type, title, coverUrl }, className = 'w-10' }: Props) => {
  if (type === 'TEXTBOOK') return <BookCover title={title} coverUrl={coverUrl} className={className} />;
  const Icon = type === 'LECTURE' ? MonitorPlay : Pencil;
  return (
    <span data-cover aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-primary">
      <Icon className="size-5" />
    </span>
  );
};
