import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { processLongDate, processNumber } from '@/goals/goal';
import { type BodyLog, processBodyRequest } from './body';
import type { InbodyResult } from './inbody';

type Props = {
  result: InbodyResult;
  logs: BodyLog[];
  onClose: () => void;
  onSaved: (count: number) => void;
};

/** 이미지에서 읽은 값을 확인하고 고친 뒤 저장한다 */
export const InbodyDialog = ({ result, logs, onClose, onSaved }: Props) => {
  const [rows, setRows] = useState(() =>
    result.readings.map((reading, index) => ({
      ...reading,
      weight: reading.weight?.toString() ?? '',
      muscle: reading.muscle?.toString() ?? '',
      fat: reading.fat?.toString() ?? '',
      saved: logs.find(({ date }) => date === reading.date),
      // 지난 기록은 이미 적은 것을 덮어쓰거나 잘못 읽은 것이 섞이지 않게, 직접 골라야 저장한다
      isPicked: index === 0 || (!reading.isDoubtful && !logs.some(({ date }) => date === reading.date)),
    })),
  );
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const processFields = (row: (typeof rows)[number]) => {
    // 저장할 날에는 수치가 하나는 있어야 한다
    const isEmpty = ![row.weight, row.muscle, row.fat].some((text) => text.trim());
    return [
      { name: 'weight', label: '체중 (kg)', max: 500 },
      { name: 'muscle', label: '골격근량 (kg)', max: 500 },
      row.fatField === 'fatMass'
        ? { name: 'fat', label: '체지방량 (kg)', max: processNumber(row.weight) ?? 500 }
        : { name: 'fat', label: '체지방률 (%)', max: 100 },
    ].map((field) => {
      const name = field.name as 'weight' | 'muscle' | 'fat';
      const value = processNumber(row[name]);
      return { ...field, name, isWrong: isEmpty || (!!row[name].trim() && (value === null || value <= 0 || value > field.max)) };
    });
  };

  const picked = rows.filter(({ isPicked }) => isPicked);
  const isWrong = picked.some((row) => processFields(row).some((field) => field.isWrong));

  const handleChange = (date: string, change: Partial<(typeof rows)[number]>) =>
    setRows(rows.map((row) => (row.date === date ? { ...row, ...change } : row)));

  const handleSave = async () => {
    setIsSending(true);
    setMessage('');
    for (const { date, weight, muscle, fat, fatField, saved } of picked) {
      const response = await processBodyRequest('PUT', `/${date}`, {
        weight: processNumber(weight),
        muscle: processNumber(muscle),
        [fatField]: processNumber(fat),
        // 인바디에는 허리둘레가 없으므로 이미 적은 값을 지킨다
        waist: saved?.waist ?? null,
      });
      if (!response?.ok) {
        // 같은 날짜로 다시 보내도 하나만 남으므로 처음부터 다시 저장하면 된다
        setMessage('모두 저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
        return setIsSending(false);
      }
    }
    onSaved(picked.length);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>읽은 값 확인</DialogTitle>
        <p className="text-sm text-muted-foreground">
          이미지와 비교하고 틀린 숫자는 고쳐 주세요. 이미지는 이 기기 안에서만 읽고 저장하지 않아요.
        </p>
        {rows.length > 1 && (
          <label className="flex min-h-12 cursor-pointer items-center gap-3 justify-self-start pr-3">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              ref={(input) => {
                // 일부만 골랐을 때의 표시는 속성으로 줄 수 없다
                if (input) input.indeterminate = picked.length > 0 && picked.length < rows.length;
              }}
              checked={picked.length === rows.length}
              onChange={(event) => setRows(rows.map((row) => ({ ...row, isPicked: event.target.checked })))}
            />
            <span className="font-semibold">전체 선택</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {rows.length}개 중 {picked.length}개
            </span>
          </label>
        )}
        <img
          src={result.previewUrl}
          alt="올린 인바디 이미지"
          className="max-h-72 w-full rounded-md border bg-white object-contain"
        />
        <ul className="grid min-w-0 gap-3">
          {rows.map((row) => (
            <li key={row.date} className="grid gap-1 rounded-md border bg-card px-4 pt-1 pb-4">
              <label className="flex min-h-12 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  checked={row.isPicked}
                  onChange={(event) => handleChange(row.date, { isPicked: event.target.checked })}
                />
                <span className="font-semibold">{processLongDate(row.date)}</span>
              </label>
              {row.saved && (
                <p className="text-sm text-muted-foreground">이미 기록한 날이에요. 저장하면 허리둘레만 남기고 바꿔요.</p>
              )}
              {row.isDoubtful && <p className="text-sm text-p2">잘못 읽었을 수 있어요. 숫자를 다시 확인해 주세요.</p>}
              <div className="grid grid-cols-3 items-end gap-2">
                {processFields(row).map(({ name, label, isWrong }) => (
                  <label key={name} className="grid min-w-0 gap-1">
                    <span className="text-xs text-muted-foreground">{label}</span>
                    <Input
                      aria-label={`${processLongDate(row.date)} ${label}`}
                      aria-invalid={(row.isPicked && isWrong) || undefined}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={8}
                      value={row[name]}
                      onChange={(event) => handleChange(row.date, { [name]: event.target.value })}
                      className="tabular-nums"
                    />
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {isWrong ? '저장할 날의 숫자를 확인해 주세요. 체지방량은 체중보다 클 수 없어요.' : message}
        </p>
        <Button type="button" disabled={!picked.length || isWrong || isSending} onClick={handleSave}>
          {picked.length ? `기록 ${picked.length}개 저장` : '저장할 날을 골라 주세요'}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
