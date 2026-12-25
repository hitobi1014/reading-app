import { Button } from '@/components/ui/button';

type Props = { isLoaded: boolean; isFailed: boolean; onRetry: () => void };

export const LoadState = ({ isLoaded, isFailed, onRetry }: Props) => {
  if (isFailed) {
    return (
      <div role="alert" className="grid justify-items-start gap-3">
        <p>
          {isLoaded ? '새 내용을 불러오지 못해 전에 본 목록이 보여요.' : '할 일을 불러오지 못했어요.'} 연결을 확인하고 다시
          불러와 주세요.
        </p>
        <Button type="button" variant="outline" onClick={onRetry}>
          다시 불러오기
        </Button>
      </div>
    );
  }
  return isLoaded ? null : <p className="text-muted-foreground">할 일을 불러오는 중이에요</p>;
};
