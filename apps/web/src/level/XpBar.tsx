type Props = { xp: number; startXp: number; nextXp: number | null };

export const XpBar = ({ xp, startXp, nextXp }: Props) => (
  <span aria-hidden="true" className="block h-2 overflow-hidden rounded-[2px] bg-muted">
    <span className="block h-full bg-moon" style={{ width: `${nextXp ? ((xp - startXp) / (nextXp - startXp)) * 100 : 100}%` }} />
  </span>
);
