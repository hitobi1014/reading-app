/** 아직 보지 않은 새 소식이 있다는 표시 */
export const NewDot = ({ className = '' }: { className?: string }) => (
  <span className={`size-2 shrink-0 rounded-full bg-primary ${className}`}>
    <span className="sr-only">새 소식 있음</span>
  </span>
);
