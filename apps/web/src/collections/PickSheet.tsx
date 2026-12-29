import { type FormEvent, useState } from 'react';
import { processBookRequest } from '@/books/book';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { type Collection, MAX_NAME_LENGTH, processCreateCollection } from './collection';

type Props = {
  bookId: string;
  collections: Collection[];
  onClose: () => void;
  /** 새 컬렉션을 만든 뒤에 부른다. 목록을 새로 불러와야 한다 */
  onCreated: () => Promise<void>;
  onSaved: () => void;
};

/** 책 한 권을 넣을 컬렉션을 고르는 창. 여기서 새로 만들 수도 있다 */
export const PickSheet = ({ bookId, collections, onClose, onCreated, onSaved }: Props) => {
  const [ids, setIds] = useState(() => collections.filter(({ bookIds }) => bookIds.includes(bookId)).map(({ id }) => id));
  const [name, setName] = useState('');
  /** 이름을 비운 채 만들기를 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isMissing = isTried && !name.trim();

  /** 쓴 이름으로 만들고 체크한다. 만들지 못하면 null */
  const processCreate = async () => {
    const created = await processCreateCollection(name);
    if ('error' in created) {
      setMessage(created.error);
      return null;
    }
    const next = [...ids, created.id];
    setIds(next);
    setName('');
    setIsTried(false);
    await onCreated();
    return next;
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    setMessage('');
    await processCreate();
    setIsSending(false);
  };

  const handleSave = async () => {
    setIsSending(true);
    setMessage('');
    // 이름을 쓰고 만들기를 누르지 않았어도 버리지 않고 만들어 넣는다
    const saving = name.trim() ? await processCreate() : ids;
    const response = saving && (await processBookRequest('PUT', `/${bookId}/collections`, { ids: saving }));
    if (response?.ok) return onSaved();
    if (saving) setMessage('저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.');
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        className="grid-cols-1"
        onOpenAutoFocus={(event) => {
          // 고를 것이 있으면 폰의 키보드가 바로 올라와 목록을 가리지 않게 한다
          if (!collections.length) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <SheetTitle>컬렉션 고르기</SheetTitle>
        {collections.length > 0 && (
          <ul className={`${LIST_CLASS} max-h-[45dvh] overflow-y-auto`}>
            {collections.map(({ id, name: label, bookIds }) => (
              <li key={id}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-accent/50">
                  <input
                    type="checkbox"
                    checked={ids.includes(id)}
                    onChange={() => setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])}
                    className="size-6 shrink-0 accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                  <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{bookIds.length}권</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleCreate} className="grid gap-1">
          <label htmlFor="new-collection" className="font-medium">
            새 컬렉션 이름
          </label>
          <div className="flex gap-2">
            <Input
              id="new-collection"
              aria-invalid={isMissing || undefined}
              aria-describedby="new-collection-error"
              placeholder="예: 여름에 읽은 책"
              autoComplete="off"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" variant="outline" disabled={isSending}>
              만들기
            </Button>
          </div>
          <FieldError id="new-collection-error" text={isMissing && '컬렉션 이름을 입력해 주세요.'} />
        </form>
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
        <Button type="button" disabled={isSending} onClick={handleSave}>
          저장
        </Button>
      </SheetContent>
    </Sheet>
  );
};
