import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { processFoldMotion } from './motion';

type Props = { isOpen: boolean; children: ReactNode };

/** 자리가 벌어지며 펼쳐지고 접히며 사라지는 내용. 처음부터 펼쳐져 있으면 움직이지 않는다 */
export const Fold = ({ isOpen, children }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(isOpen);
  /** 접히는 동안에는 isOpen이 아니어도 남아 있다 */
  const [isShown, setIsShown] = useState(isOpen);
  if (isOpen && !isShown) setIsShown(true);

  useLayoutEffect(() => {
    if (wasOpen.current === isOpen || !ref.current) return;
    wasOpen.current = isOpen;
    const motion = processFoldMotion(ref.current, isOpen);
    if (!isOpen) motion.onfinish = () => setIsShown(false);
    return () => motion.cancel();
  }, [isOpen]);

  return (
    isShown && (
      <div ref={ref} inert={!isOpen}>
        {children}
      </div>
    )
  );
};
