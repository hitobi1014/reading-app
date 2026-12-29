import { type FormEvent, useState } from 'react';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { processRequest } from '@/offline';
import { type Book, BOOK_FORMATS } from './book';

type Props = {
  format: Book['format'];
  onClose: () => void;
  onSaved: (format: Book['format']) => void;
};

/** 책을 추가할 때 먼저 골라 둘 종류를 정하는 창 */
export const DefaultFormatSheet = ({ format, onClose, onSaved }: Props) => {
  const [picked, setPicked] = useState(format);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    const response = await processRequest('PATCH', '/api/me', { defaultFormat: picked });
    if (response?.ok) return onSaved(picked);
    setMessage('저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>주로 읽는 책 종류</SheetTitle>
        <p className="text-muted-foreground">책을 추가할 때 먼저 골라 둬요. 책마다 바꿀 수 있어요.</p>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <fieldset className={LIST_CLASS}>
            <legend className="sr-only">책 종류</legend>
            {BOOK_FORMATS.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-14 cursor-pointer items-center gap-3 px-4 outline-ring hover:bg-accent/50 has-focus-visible:outline-3"
              >
                <input
                  type="radio"
                  name="default-format"
                  className="size-6 shrink-0 accent-primary outline-none"
                  checked={picked === value}
                  onChange={() => setPicked(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            저장
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
