import type { ComponentProps } from 'react';
import { Fold } from './Fold';
import { FoldButton } from './FoldButton';

type Props = ComponentProps<typeof FoldButton> & { label: string };

/** 누르면 아래에 내용이 펼쳐지는 줄. 간격까지 함께 접히게 내용과 한 묶음으로 둔다 */
export const FoldSection = ({ isOpen, onToggle, label, children }: Props) => (
  <div className="grid min-w-0">
    <FoldButton isOpen={isOpen} onToggle={onToggle}>
      {label}
    </FoldButton>
    <Fold isOpen={isOpen}>
      <div className="grid min-w-0 gap-3 pt-3">{children}</div>
    </Fold>
  </div>
);
