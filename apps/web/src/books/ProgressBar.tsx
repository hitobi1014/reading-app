import { Bar } from '@/components/Bar';
import { type Book, processPercent } from './book';

type Props = { book: Book };

export const ProgressBar = ({ book }: Props) => <Bar percent={processPercent(book) ?? 0} />;
