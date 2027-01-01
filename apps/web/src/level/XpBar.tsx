type Props = {
  xp: number;
  startXp: number;
  nextXp: number | null;
  /** 레벨이 방금 올랐으면 끝까지 찼다가 새 레벨에서 다시 시작한다 */
  hasLevelUp?: boolean;
};

export const XpBar = ({ xp, startXp, nextXp, hasLevelUp = false }: Props) => (
  <span aria-hidden="true" className="block h-2 overflow-hidden rounded-[2px] bg-muted">
    <span
      className={`block h-full bg-moon ease-out motion-safe:transition-[width] motion-safe:duration-300 ${hasLevelUp ? 'xp-up' : ''}`}
      style={{ width: `${nextXp ? ((xp - startXp) / (nextXp - startXp)) * 100 : 100}%` }}
    />
  </span>
);
