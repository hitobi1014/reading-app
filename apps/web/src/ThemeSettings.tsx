import { useState } from 'react';

export type Theme = {
  themeColor: 'GREEN' | 'BLUE' | 'VIOLET';
  themeMode: 'LIGHT' | 'DARK' | 'SYSTEM';
};

const COLORS = [
  { value: 'GREEN', label: '초록', swatch: 'bg-[#115e59]' },
  { value: 'BLUE', label: '파랑', swatch: 'bg-[#1d4ed8]' },
  { value: 'VIOLET', label: '보라', swatch: 'bg-[#7c3aed]' },
] as const;

const MODES = [
  { value: 'LIGHT', label: '라이트' },
  { value: 'DARK', label: '다크' },
  { value: 'SYSTEM', label: '기기 설정' },
] as const;

type Props = { theme: Theme; onChange: (change: Partial<Theme>) => void };

export const ThemeSettings = ({ theme, onChange }: Props) => {
  const [message, setMessage] = useState('');

  const handleChange = async (change: Partial<Theme>) => {
    // 고른 색을 바로 보여 주고, 저장하지 못하면 되돌린다
    onChange(change);
    setMessage('');
    const response = await fetch('/api/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    }).catch(() => null);
    if (!response?.ok) {
      onChange(change.themeColor ? { themeColor: theme.themeColor } : { themeMode: theme.themeMode });
      setMessage('화면 색을 저장하지 못해 되돌렸어요. 잠시 뒤 다시 골라 주세요.');
    }
  };

  return (
    <section className="grid gap-4">
      <h2 className="text-2xl">화면 색</h2>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="mb-2 text-muted-foreground">메인 색</legend>
        {COLORS.map(({ value, label, swatch }) => (
          <label
            key={value}
            className="grid cursor-pointer justify-items-center gap-2 rounded-md border bg-card px-2 py-3 font-semibold outline-offset-2 outline-ring has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-3"
          >
            <input
              type="radio"
              name="theme-color"
              className="sr-only"
              checked={theme.themeColor === value}
              onChange={() => handleChange({ themeColor: value })}
            />
            <span className={`h-6 w-16 rounded-sm ${swatch}`} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="mb-2 text-muted-foreground">밝기</legend>
        {MODES.map(({ value, label }) => (
          <label
            key={value}
            className="grid min-h-12 cursor-pointer place-items-center rounded-md border bg-card px-2 font-semibold outline-offset-2 outline-ring has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3"
          >
            <input
              type="radio"
              name="theme-mode"
              className="sr-only"
              checked={theme.themeMode === value}
              onChange={() => handleChange({ themeMode: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <p role="alert" className="text-destructive empty:hidden">
        {message}
      </p>
    </section>
  );
};
