import { Input } from '@/components/ui/input';

type Props = {
  /** 화면 낭독기가 읽을 이름 */
  name: string;
  /** 23:54. 비워 두면 null */
  time: string | null;
  onChange: (time: string | null) => void;
};

export const TimeInput = ({ name, time, onChange }: Props) => (
  <Input
    type="time"
    aria-label={name}
    value={time ?? ''}
    onChange={(event) => onChange(event.target.value || null)}
    className="w-38 tabular-nums"
  />
);
