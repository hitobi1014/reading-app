import { Button } from '@/components/ui/button';

type Props = {
  /** 무엇을 불러오는지. 조사까지 쓴다 */
  name?: string;
  isLoaded: boolean;
  isFailed: boolean;
  onRetry: () => void;
};

export const LoadState = ({ name = '할 일을', isLoaded, isFailed, onRetry }: Props) => {
  if (isFailed) {
    return (
      <div role="alert" className="grid justify-items-start gap-3">
        <p>
          {isLoaded ? '새 내용을 불러오지 못해 전에 본 내용이 보여요.' : `${name} 불러오지 못했어요.`} 연결을 확인하고 다시
          불러와 주세요.
        </p>
        <Button type="button" variant="outline" onClick={onRetry}>
          다시 불러오기
        </Button>
      </div>
    );
  }
  // 금방 불러오면 글자가 번쩍이지 않게 잠깐 기다렸다 보여 준다
  return isLoaded ? null : <p className="animate-in fill-mode-backwards text-muted-foreground delay-200 fade-in">{name} 불러오는 중이에요</p>;
};
