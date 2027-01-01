import { flushSync } from 'react-dom';

/** 자리를 옮기거나 접히는 움직임. index.css의 --ease-in-out과 같다 */
export const EASE_IN_OUT = 'cubic-bezier(.77, 0, .175, 1)';
/** 나타나거나 나아가는 움직임. index.css의 --ease-out과 같다 */
export const EASE_OUT = 'cubic-bezier(.23, 1, .32, 1)';
const FOLD_MS = 240;

/** 기기에서 움직임 줄이기를 켰는지 */
export const processIsCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 높이를 벌리거나 접는다. 움직임을 줄인 기기에서는 흐려지기만 한다 */
export const processFoldMotion = (element: HTMLElement, isOpening: boolean) => {
  const closed = processIsCalm() ? { opacity: 0 } : { height: 0, opacity: 0, clipPath: 'inset(0 -100vw)' };
  const opened = processIsCalm() ? { opacity: 1 } : { height: `${element.offsetHeight}px`, opacity: 1, clipPath: 'inset(0 -100vw)' };
  return element.animate(isOpening ? [closed, opened] : [opened, closed], {
    duration: FOLD_MS,
    easing: EASE_IN_OUT,
    fill: isOpening ? 'none' : 'forwards',
  });
};

/** 고칠 칸을 좌우로 한 번 흔든다 */
export const processShake = (element: HTMLElement) => {
  if (processIsCalm()) return;
  element.animate({ translate: ['0', '-4px', '4px', '0'] }, { duration: 200, easing: 'ease-in-out' });
};

/**
 * 창이나 알림의 ref에 넣으면, React가 없앨 때 똑같은 복사본이 잠깐 남아 사라지는 움직임을 보여 준다.
 * 진짜는 바로 없어지므로 초점과 다음 동작은 기다리지 않는다
 */
export const processExit = (node: HTMLElement | null) => {
  if (!node) return;
  return () => {
    // 스스로 닫힘 움직임을 마치고 없어지는 창
    if (node.dataset.state === 'closed') return;
    const ghost = node.cloneNode(true) as HTMLElement;
    const { scrollTop } = node;
    queueMicrotask(() => {
      // 없어진 것이 아니라 ref만 다시 이어졌다
      if (node.isConnected) return;
      // 열린 창을 찾는 코드와 같은 이름의 라디오가 복사본을 진짜로 여기지 않게 한다
      for (const name of ['id', 'name', 'role', 'data-slot']) ghost.removeAttribute(name);
      for (const child of ghost.querySelectorAll('[id], [name]')) {
        child.removeAttribute('id');
        child.removeAttribute('name');
      }
      ghost.dataset.state = 'closed';
      ghost.inert = true;
      ghost.ariaHidden = 'true';
      ghost.style.pointerEvents = 'none';
      document.body.append(ghost);
      ghost.scrollTop = scrollTop;
      void Promise.allSettled(ghost.getAnimations().map(({ finished }) => finished)).then(() => ghost.remove());
    });
  };
};

/** 화면 전체를 잠깐 흐리며 바꾼다. 지원하지 않는 브라우저에서는 바로 바뀐다 */
export const processCrossFade = (handleChange: () => void) => {
  if (document.startViewTransition) document.startViewTransition(() => flushSync(handleChange));
  else handleChange();
};
