import type { LucideIcon } from 'lucide-react';

type Props = {
  Icon: LucideIcon;
  isEarned: boolean;
  /** 처음 보는 배지면 색이 들어오기 시작할 때까지의 시간(ms) */
  delay?: number;
};

/** 받지 못한 배지는 그림을 채워 실루엣으로 보여 준다 */
export const BadgeIcon = ({ Icon, isEarned, delay }: Props) => (
  <span
    aria-hidden="true"
    className={`grid size-12 shrink-0 place-items-center rounded-full border-3 ${
      isEarned ? 'border-primary bg-primary/10 text-primary' : 'bg-muted text-muted-foreground/40'
    } ${delay === undefined ? '' : 'badge-new shine fill-in'}`}
    style={{ animationDelay: delay === undefined ? undefined : `${delay}ms` }}
  >
    <Icon className={`size-6 ${isEarned ? '' : 'fill-current'}`} />
  </span>
);
