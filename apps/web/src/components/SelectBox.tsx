import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { processIsSaveKey } from './SaveShortcut';

type Props = {
  /** 화면 낭독기가 읽을 이름. label로 감쌌으면 없어도 된다 */
  name?: string;
  value: string;
  options: { value: string; label: string }[];
  /** 고른 값이 options에 없을 때 보일 글자 */
  placeholder?: string;
  onChange: (value: string) => void;
};

// Radix는 빈 글자를 항목의 값으로 쓸 수 없다
const EMPTY = 'EMPTY';

export const SelectBox = ({ name, value, options, placeholder, onChange }: Props) => (
  <Select
    value={options.some((option) => option.value === value) ? value || EMPTY : ''}
    onValueChange={(picked) => onChange(picked === EMPTY ? '' : picked)}
  >
    {/* 저장 단축키를 눌렀을 때 목록까지 열리지 않게 한다 */}
    <SelectTrigger aria-label={name} onKeyDown={(event) => processIsSaveKey(event) && event.preventDefault()}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value || EMPTY}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
