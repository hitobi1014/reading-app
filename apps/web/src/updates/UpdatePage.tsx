import { type MouseEvent, useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { LazyDescriptionField } from '@/tasks/LazyDescriptionField';
import { processReadUpdate, UPDATE_KINDS, UPDATES } from './updates';

export const UpdatePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const update = UPDATES.find((item) => item.id === id);

  useEffect(() => {
    if (update) processReadUpdate(update.id);
  }, [update]);

  // 편집기는 링크를 새 창으로 열기 때문에, 앱 안의 화면은 먼저 받아서 바로 옮긴다
  const handleClick = (event: MouseEvent) => {
    const link = (event.target as HTMLElement).closest('a');
    if (link?.origin !== location.origin || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    scrollTo(0, 0);
    void navigate(link.pathname);
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-4 px-5 py-6">
      <div>
        <PageLink to="/updates" isBack className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          업데이트 소식
        </PageLink>
        {update && (
          <>
            <p className="flex gap-2">
              <span className={`font-semibold ${UPDATE_KINDS[update.kind].color}`}>
                {UPDATE_KINDS[update.kind].label}
              </span>
              <span className="text-muted-foreground tabular-nums">{update.version}</span>
            </p>
            <h1 className="mt-1 text-3xl wrap-anywhere">{update.title}</h1>
          </>
        )}
      </div>
      {update ? (
        <div className="update-post" onClickCapture={handleClick}>
          <LazyDescriptionField name="업데이트 내용" description={update.content} />
        </div>
      ) : (
        <p>없는 소식이에요. 업데이트 소식에서 다른 글을 골라 주세요.</p>
      )}
    </div>
  );
};
