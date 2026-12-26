import type { LucideIcon } from 'lucide-react';

type Props = { Icon: LucideIcon; isEarned: boolean; title: string; detail: string };

/** 받지 못한 배지는 그림을 채워 실루엣으로 보여 준다 */
export const BadgeItem = ({ Icon, isEarned, title, detail }: Props) => (
  <li className="flex items-center gap-3 px-4 py-3">
    <span
      aria-hidden="true"
      className={`grid size-12 shrink-0 place-items-center rounded-full border-3 ${
        isEarned ? 'border-primary bg-primary/10 text-primary' : 'bg-muted text-muted-foreground/40'
      }`}
    >
      <Icon className={`size-6 ${isEarned ? '' : 'fill-current'}`} />
    </span>
    <span className="grid min-w-0">
      <span className={isEarned ? 'font-semibold' : 'text-muted-foreground'}>{title}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{detail}</span>
    </span>
  </li>
);
