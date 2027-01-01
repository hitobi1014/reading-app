import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import type { Book } from './book';
import { Moons } from './Moons';

type Props = { book: Book; onEdit: () => void };

export const ReviewCard = ({ book: { rating, shortReview, longReview }, onEdit }: Props) => {
  const hasReview = !!(rating || shortReview || longReview);
  return (
    <Card>
      <CardHeader>
        <CardTitle>완독 후기</CardTitle>
        <Button type="button" variant="outline" onClick={onEdit}>
          {hasReview ? '후기 수정' : '후기 쓰기'}
        </Button>
      </CardHeader>
      <CardContent>
        {!hasReview && <p className="text-muted-foreground">별점과 한 줄 평을 남겨 보세요.</p>}
        {rating && (
          <p className="flex items-center gap-3">
            <span className="w-40">
              <Moons rating={rating} />
            </span>
            <span className="text-lg font-semibold tabular-nums">
              <span className="sr-only">별점 </span>
              {rating}점
            </span>
          </p>
        )}
        {shortReview && <p className="text-lg font-semibold wrap-anywhere">{shortReview}</p>}
        {longReview && (
          <details className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-muted-foreground outline-ring focus-visible:outline-3 [&::-webkit-details-marker]:hidden">
              긴 후기
              <ChevronDown aria-hidden="true" className="transition-[rotate] group-open:rotate-180" />
            </summary>
            {/* 편집기는 처음 받은 내용만 쓰므로, 고치면 새로 만든다 */}
            <LazyDescriptionField key={longReview} name="긴 후기" description={longReview} />
          </details>
        )}
      </CardContent>
    </Card>
  );
};
