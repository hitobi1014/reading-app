import { type FormEvent, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { LIST_CLASS } from '@/components/list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DeleteButton } from './DeleteButton';

type Props = {
  tags: string[];
  onClose: () => void;
  /** 태그를 바꾼 뒤에 부른다. 삭제했으면 newName이 null이다 */
  onSaved: (name: string, newName: string | null, text: string) => void;
};

export const TagDialog = ({ tags, onClose, onSaved }: Props) => {
  const [name, setName] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isNameMissing = isTried && !newName;
  const isMerging = newName !== name && tags.includes(newName);

  const processSend = async (request: Promise<Response>, savedName: string | null, text: string) => {
    setIsSending(true);
    const response = await request.catch(() => null);
    // 다른 기기에서 이미 지운 태그를 지웠으면 바라던 결과와 같다
    if (response?.ok || (response?.status === 404 && !savedName)) return onSaved(name!, savedName, text);
    setMessage(
      response?.status === 404
        ? '이미 없는 태그예요. 창을 닫고 다시 골라 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    );
    setIsSending(false);
  };

  const handleRename = (event: FormEvent) => {
    event.preventDefault();
    if (!newName) {
      setIsTried(true);
      return processFocusMissing();
    }
    const request = fetch('/api/tags', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, newName }),
    });
    void processSend(
      request,
      newName,
      isMerging ? `#${name} 태그를 #${newName} 태그와 합쳤어요.` : `#${newName} 태그로 바꿨어요.`,
    );
  };

  const handleDelete = () =>
    processSend(
      fetch(`/api/tags?name=${encodeURIComponent(name!)}`, { method: 'DELETE' }),
      null,
      `#${name} 태그를 삭제했어요. 할 일은 그대로 있어요.`,
    );

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{name === null ? '바꿀 태그 고르기' : '태그 수정'}</DialogTitle>
        {name === null ? (
          <ul className={LIST_CLASS}>
            {tags.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  onClick={() => {
                    setName(tag);
                    setNewName(tag);
                  }}
                  className="flex min-h-13 w-full items-center justify-between gap-3 px-4 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3 focus-visible:-outline-offset-3"
                >
                  <span className="min-w-0 wrap-anywhere">#{tag}</span>
                  <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <form onSubmit={handleRename} className="grid gap-4">
            <div className="grid gap-1">
              <label className="grid gap-2">
                태그 이름
                <Input
                  autoFocus
                  aria-invalid={isNameMissing || undefined}
                  aria-describedby="tag-name-error"
                  autoComplete="off"
                  maxLength={30}
                  value={newName}
                  // 제목에서 #으로 고르므로 빈칸과 #은 넣을 수 없다
                  onChange={(event) => setNewName(event.target.value.replace(/[\s#]/g, ''))}
                />
              </label>
              <FieldError id="tag-name-error" text={isNameMissing && '이름을 입력해 주세요.'} />
            </div>
            {isMerging && <p className="text-muted-foreground">이미 있는 태그예요. 두 태그를 합치면 다시 나눌 수 없어요.</p>}
            <p role="alert" className="text-destructive empty:hidden">
              {message}
            </p>
            <Button type="submit" disabled={isSending || newName === name}>
              {isMerging ? `#${newName} 태그와 합치기` : '이름 변경'}
            </Button>
            <DeleteButton
              question={`#${name} 태그를 삭제할까요? 할 일은 그대로 두고 태그만 떼요.`}
              isDisabled={isSending}
              onDelete={handleDelete}
            />
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
