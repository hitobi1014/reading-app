import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const PRESETS = [
  { text: '', label: '계속' },
  { text: '1', label: '1일' },
  { text: '7', label: '7일' },
  { text: '30', label: '30일' },
  { text: '365', label: '1년' },
];

type Props = {
  /** 입력 칸에 쓴 글자. 비어 있으면 계속한다 */
  text: string;
  isCustom: boolean;
  /** 직접 쓰는 칸을 비운 채 저장을 눌렀다 */
  isMissing: boolean;
  onChange: (text: string, isCustom: boolean) => void;
};

export const DurationPicker = ({ text, isCustom, isMissing, onChange }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const options = [
    ...PRESETS.map((preset) => ({ ...preset, isCustom: false })),
    { text: isCustom ? text : '', label: '사용자 설정', isCustom: true },
  ];
  const picked = options.find((option) => option.isCustom === isCustom && option.text === text)!;

  return (
    <div className="flex flex-wrap gap-2">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-38 justify-between px-3 font-normal has-[>svg]:px-3"
            aria-label={`목표 일수, ${picked.label}`}
          >
            {picked.label}
            <ChevronDown aria-hidden="true" className="text-primary" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid w-48">
          {options.map((option) => (
            <Button
              key={option.label}
              type="button"
              variant="ghost"
              aria-pressed={option === picked}
              className="justify-start px-3 has-[>svg]:px-3"
              onClick={() => {
                setIsOpen(false);
                onChange(option.text, option.isCustom);
              }}
            >
              {option.label}
              {option === picked && <Check aria-hidden="true" className="ml-auto text-primary" />}
            </Button>
          ))}
        </PopoverContent>
      </Popover>
      {isCustom && (
        <label className="flex items-center gap-2">
          <Input
            aria-label="목표 일수 직접 쓰기"
            aria-invalid={isMissing || undefined}
            aria-describedby="habit-duration-error"
            placeholder="100"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={text}
            onChange={(event) => onChange(event.target.value, true)}
            className="w-20 text-center tabular-nums"
          />
          일
        </label>
      )}
    </div>
  );
};
