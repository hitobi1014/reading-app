import { ExternalLink } from 'lucide-react';

type Props = {
  url: string;
  /** 같은 이름의 링크가 여러 개라, 소리로 들을 때 어느 기록의 것인지 구분한다 */
  of: string;
};

/** 기록에 붙인 GitHub이나 노션 정리를 새 창으로 연다. 바로 위의 기록에 붙여 보인다 */
export const StudyNoteLink = ({ url, of }: Props) => (
  <a
    href={url}
    target="_blank"
    rel="noreferrer"
    className="-mt-2 flex min-h-12 w-fit items-center gap-1.5 px-4 font-semibold text-primary"
  >
    <ExternalLink aria-hidden="true" className="size-4" />
    정리 보기
    <span className="sr-only">({of}, 새 창)</span>
  </a>
);
