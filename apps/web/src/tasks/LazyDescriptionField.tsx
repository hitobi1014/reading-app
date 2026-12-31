import { type ComponentProps, lazy, Suspense } from 'react';
import { processPlainText } from '@/components/markdown';
import type { DescriptionField } from './DescriptionField';

// 편집기가 앱의 나머지만큼 커서, 필요할 때만 불러온다
const LoadedField = lazy(() =>
  import('./DescriptionField').then(
    (module) => ({ default: module.DescriptionField }),
    () => ({
      default: ({ name }: ComponentProps<typeof DescriptionField>) => (
        <p className="px-3 pb-3 text-destructive">{name} 칸을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.</p>
      ),
    }),
  ),
);

export const LazyDescriptionField = (props: ComponentProps<typeof DescriptionField>) => (
  <Suspense
    fallback={
      props.onChange ? (
        <p className="min-h-18 px-3 text-muted-foreground">{props.placeholder ?? props.name}</p>
      ) : (
        <p className="wrap-anywhere whitespace-pre-wrap">{processPlainText(props.description)}</p>
      )
    }
  >
    <LoadedField {...props} />
  </Suspense>
);
