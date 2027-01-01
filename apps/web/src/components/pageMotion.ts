import { flushSync } from 'react-dom';
import { processIsCalm } from './motion';

/** 옮겨 갈 표지가 나올 때까지 기다리는 가장 긴 시간. 넘으면 흐려지기만 한다 */
const WAIT_MS = 200;

let running: ViewTransition | null = null;
let marked: HTMLElement | null = null;

/** 같은 이름이 화면에 둘 있으면 움직이지 않으므로 한 번에 하나만 표시한다 */
const processMark = (cover: HTMLElement | null) => {
  if (marked) marked.style.viewTransitionName = '';
  marked = cover;
  if (marked) marked.style.viewTransitionName = 'cover';
};

/** 링크나 링크가 있는 줄의 표지. 화면 밖에 있으면 없는 것으로 본다 */
const processRowCover = (link: Element) => {
  const cover = (link.querySelector('[data-cover]') ?? link.closest('li')?.querySelector('[data-cover]')) as HTMLElement | null;
  const { top, bottom } = cover?.getBoundingClientRect() ?? { top: 0, bottom: 0 };
  return bottom > 0 && top < innerHeight ? cover : null;
};

/** 책장의 책등이면 표지로 돌면서 옮겨 간다(index.css) */
const processMarkTurn = (cover: HTMLElement | null) =>
  document.documentElement.toggleAttribute('data-page-turn', !!cover?.closest('[data-spine]'));

const processPageCover = () => document.querySelector<HTMLElement>('[data-page-cover] [data-cover]');

/** 상세를 열거나 상세에서 돌아간다. 지원하지 않는 브라우저에서는 바로 바뀐다 */
export const processPageMotion = (link: HTMLElement, isBack: boolean, handleChange: () => void) => {
  if (!document.startViewTransition) return handleChange();
  const detailPath = location.pathname;
  const cover = processIsCalm() ? null : isBack ? processPageCover() : processRowCover(link);

  /** 옮겨 갈 표지. 아직 불러오는 중이면 undefined, 불러왔는데 표지가 없으면 null */
  const processNextCover = () => {
    if (!isBack) return processPageCover() ?? undefined;
    const links = [...document.querySelectorAll(`main a[href="${detailPath}"]`)];
    return links.length ? (links.map(processRowCover).find(Boolean) ?? null) : undefined;
  };

  processMark(cover);
  processMarkTurn(cover);
  document.documentElement.dataset.pageMotion = isBack ? 'back' : 'open';
  const transition = document.startViewTransition(async () => {
    processMark(null);
    flushSync(handleChange);
    if (!cover) return;
    const endAt = performance.now() + WAIT_MS;
    let next = processNextCover();
    while (next === undefined && performance.now() < endAt) {
      await new Promise((resolve) => setTimeout(resolve, 16));
      next = processNextCover();
    }
    if (running !== transition) return;
    processMark(next ?? null);
    if (isBack) processMarkTurn(next ?? null);
  });
  running = transition;
  // 움직이는 중에 다른 화면으로 가면 앞의 움직임은 건너뛴다
  transition.ready.catch(() => null);
  void transition.finished.finally(() => {
    if (running !== transition) return;
    processMark(null);
    processMarkTurn(null);
    delete document.documentElement.dataset.pageMotion;
  });
};
