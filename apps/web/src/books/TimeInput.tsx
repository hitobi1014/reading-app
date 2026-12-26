import { Input } from '@/components/ui/input';

type Props = {
  /** 23:54. 비워 두면 null */
  time: string | null;
  onChange: (time: string | null) => void;
};

export const TimeInput = ({ time, onChange }: Props) => (
  <Input
    type="time"
    aria-label="시작한 시각"
    value={time ?? ''}
    onChange={(event) => onChange(event.target.value || null)}
    className="w-38 tabular-nums"
  />
);
