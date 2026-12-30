type Props = { percent: number };

export const StudyBar = ({ percent }: Props) => (
  <span aria-hidden="true" className="block h-2 overflow-hidden rounded-sm bg-muted">
    <span className="block h-full bg-primary" style={{ width: `${percent}%` }} />
  </span>
);
