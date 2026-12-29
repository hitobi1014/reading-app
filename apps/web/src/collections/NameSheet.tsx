import { type FormEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import {
  type Collection,
  MAX_NAME_LENGTH,
  processCollectionRequest,
  processCreateCollection,
  processNameMessage,
} from './collection';

type Props = {
  /** 이름을 바꿀 컬렉션. 없으면 새로 만든다 */
  collection?: Collection;
  onClose: () => void;
  onSaved: (id: string) => void;
};

export const NameSheet = ({ collection, onClose, onSaved }: Props) => {
  const [name, setName] = useState(collection?.name ?? '');
  /** 이름을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isMissing = isTried && !name.trim();

  const processSave = async () => {
    if (!collection) return processCreateCollection(name);
    const response = await processCollectionRequest('PUT', `/${collection.id}`, { name });
    return response?.ok ? collection : { error: processNameMessage(response) };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    const saved = await processSave();
    if ('id' in saved) return onSaved(saved.id);
    setMessage(saved.error);
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>{collection ? '컬렉션 이름 바꾸기' : '새 컬렉션'}</SheetTitle>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-1">
            <Input
              aria-label="컬렉션 이름"
              aria-invalid={isMissing || undefined}
              aria-describedby="collection-name-error"
              placeholder="예: 여름에 읽은 책"
              autoComplete="off"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <FieldError id="collection-name-error" text={isMissing && '컬렉션 이름을 입력해 주세요.'} />
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <Button type="submit" disabled={isSending}>
            {collection ? '이름 저장' : '컬렉션 만들기'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
