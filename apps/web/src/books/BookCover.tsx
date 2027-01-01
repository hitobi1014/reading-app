import { useState } from 'react';

type Props = { title: string; coverUrl: string | null; className?: string };

/** 표지가 없거나 불러오지 못하면 제목을 적은 표지를 그린다. 옆에 제목이 있어서 읽어 주지 않는다 */
export const BookCover = ({ title, coverUrl, className = '' }: Props) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const shape = `aspect-[2/3] shrink-0 overflow-hidden rounded-[2px] border ${className}`;

  if (coverUrl && coverUrl !== failedUrl) {
    return (
      <img
        data-cover
        src={coverUrl}
        alt=""
        loading="lazy"
        className={`${shape} bg-muted object-cover`}
        onError={() => setFailedUrl(coverUrl)}
      />
    );
  }
  return (
    <span data-cover aria-hidden="true" className={`${shape} grid content-start border-l-4 border-l-primary bg-secondary p-1.5`}>
      <span className="line-clamp-4 text-xs font-semibold wrap-anywhere text-secondary-foreground">{title}</span>
    </span>
  );
};
