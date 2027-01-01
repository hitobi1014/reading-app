import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { processCrossFade } from '@/components/motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processSetFeedbackButton, useIsFeedbackButtonShown } from '@/feedback/feedbackButton';
import { canVibrate, processSetVibration, processVibrate, useIsVibrationOn } from '@/vibration';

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
  { value: 'LIGHT', label: '라이트', Icon: Sun },
  { value: 'DARK', label: '다크', Icon: Moon },
  { value: 'SYSTEM', label: '시스템', Icon: Monitor },
] as const;

const CHOICE_CLASS =
  'grid cursor-pointer justify-items-center gap-2 rounded-md border px-2 py-3 font-semibold outline-offset-2 outline-ring has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-3';

type Props = { theme: Theme; onChange: (change: Partial<Theme>) => void };

export const ThemeSettings = ({ theme, onChange }: Props) => {
  const [message, setMessage] = useState('');
  const isVibrationOn = useIsVibrationOn();
  const isFeedbackButtonShown = useIsFeedbackButtonShown();

  const handleChange = async (change: Partial<Theme>) => {
    // 고른 값을 바로 보여 주고, 저장하지 못하면 되돌린다
    processCrossFade(() => onChange(change));
    setMessage('');
    const response = await fetch('/api/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    }).catch(() => null);
    if (!response?.ok) {
      onChange(change.themeColor ? { themeColor: theme.themeColor } : { themeMode: theme.themeMode });
      setMessage('화면 설정을 저장하지 못해 되돌렸어요. 잠시 뒤 다시 골라 주세요.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>화면</CardTitle>
      </CardHeader>
      <CardContent className="gap-6">
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="mb-2 text-muted-foreground">테마</legend>
          {MODES.map(({ value, label, Icon }) => (
            <label key={value} className={CHOICE_CLASS}>
              <input
                type="radio"
                name="theme-mode"
                className="sr-only"
                checked={theme.themeMode === value}
                onChange={() => handleChange({ themeMode: value })}
              />
              <Icon aria-hidden="true" className="size-6" />
              {label}
            </label>
          ))}
          <p className="col-span-3 text-sm text-muted-foreground">시스템을 고르면 기기의 라이트, 다크 설정을 따라가요.</p>
        </fieldset>
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="mb-2 text-muted-foreground">메인 색</legend>
          {COLORS.map(({ value, label, swatch }) => (
            <label key={value} className={CHOICE_CLASS}>
              <input
                type="radio"
                name="theme-color"
                className="sr-only"
                checked={theme.themeColor === value}
                onChange={() => handleChange({ themeColor: value })}
              />
              <span className={`h-6 w-16 max-w-full rounded-sm ${swatch}`} />
              {label}
            </label>
          ))}
        </fieldset>
        {/* PC에서는 왼쪽 메뉴에 있어 화면을 가리지 않는다 */}
        <label className="flex min-h-12 cursor-pointer items-center gap-3 md:hidden">
          <input
            type="checkbox"
            checked={isFeedbackButtonShown}
            onChange={(event) => processSetFeedbackButton(event.target.checked)}
            className="size-6 shrink-0"
          />
          <span>
            의견 버튼 보이기
            <span className="block text-sm text-muted-foreground">
              화면 오른쪽 아래에 떠 있어요. 꺼도 프로필에서 의견을 보낼 수 있어요.
            </span>
          </span>
        </label>
        {canVibrate && (
          <label className="flex min-h-12 cursor-pointer items-center gap-3 md:hidden">
            <input
              type="checkbox"
              checked={isVibrationOn}
              onChange={(event) => {
                processSetVibration(event.target.checked);
                processVibrate('check');
              }}
              className="size-6 shrink-0"
            />
            <span>
              누를 때 진동
              <span className="block text-sm text-muted-foreground">할 일이나 습관을 체크하면 짧게 울려요.</span>
            </span>
          </label>
        )}
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
      </CardContent>
    </Card>
  );
};
