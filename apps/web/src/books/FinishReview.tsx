import { type ComponentProps, useState } from 'react';
import { processIsCalm } from '@/components/motion';
import { FinishMotion } from './FinishMotion';
import { ReviewSheet } from './ReviewSheet';

/** 방금 완독한 책의 표지 자리와, 후기를 쓸 수 있는지. 후기는 인터넷이 있어야 저장할 수 있다 */
export type Finish = { from?: DOMRect; canReview: boolean };

type Props = Omit<ComponentProps<typeof ReviewSheet>, 'isJustFinished'> & { finish: Finish; hasShelf: boolean };

/** 완독한 책이 책장에 꽂힌 뒤 후기 창을 연다 */
export const FinishReview = ({ finish: { from, canReview }, hasShelf, ...props }: Props) => {
  const [isPlaced, setIsPlaced] = useState(!from || processIsCalm());

  if (!isPlaced && from) {
    return (
      <FinishMotion
        book={props.book}
        from={from}
        hasShelf={hasShelf}
        onEnd={() => (canReview ? setIsPlaced(true) : props.onClose())}
      />
    );
  }
  return <ReviewSheet {...props} isJustFinished />;
};
