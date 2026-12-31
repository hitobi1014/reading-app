import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { processMonthsText } from './career';
import { useCareers } from './useCareers';

/** 목표 화면에서 경력으로 가는 줄 */
export const CareerLink = () => {
  const { data } = useCareers();
  const companies = data?.careers.filter(({ endOn }) => !endOn).map(({ company }) => company) ?? [];

  return (
    <Link
      to="/career"
      onClick={() => scrollTo(0, 0)}
      className="flex min-h-14 items-center justify-between gap-3 rounded-md border bg-card px-4 hover:bg-accent/50"
    >
      <span className="min-w-0 wrap-anywhere">
        <strong>경력</strong>{' '}
        <span className="text-sm text-muted-foreground">
          {data?.careers.length
            ? [`총 ${processMonthsText(data.months)}`, companies.length > 0 && `${companies.join(', ')} 재직 중`].filter(Boolean).join(', ')
            : '회사에서 한 일을 이력서로'}
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
    </Link>
  );
};
