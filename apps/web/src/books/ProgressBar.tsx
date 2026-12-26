import { type Book, processPercent } from './book';

type Props = { book: Book };

export const ProgressBar = ({ book }: Props) => (
  <span aria-hidden="true" className="block h-2 overflow-hidden rounded-sm bg-muted">
    <span className="block h-full bg-primary" style={{ width: `${processPercent(book) ?? 0}%` }} />
  </span>
);
