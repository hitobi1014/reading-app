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
  return isLoaded ? null : <p className="text-muted-foreground">{name} 불러오는 중이에요</p>;
};
