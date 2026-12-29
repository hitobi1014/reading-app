import { type FormEvent, useState } from 'react';
import { FieldError, processFocusMissing } from '@/components/FieldError';
import { OPTION_CLASS } from '@/components/option';
import { processIsSaveKey, SAVE_KEYS, SaveShortcut } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { PENDING_TEXT, processSend } from '@/offline';
import type { NoticeContent } from '@/tasks/Notice';
import {
  type Book,
  type Note,
  NOTE_TYPES,
  POSITION_UNITS,
  processBookRequest,
  processIsPositionText,
  processLimit,
} from './book';

type Props = {
  book: Book;
  /** 고칠 메모. 없으면 새로 쓴다 */
  note?: Note;
  onClose: () => void;
  /** 저장한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const MAX_CONTENT_LENGTH = 5000;

export const NoteSheet = ({ book, note, onClose, onChanged }: Props) => {
  const [type, setType] = useState<Note['type']>(note?.type ?? 'QUOTE');
  const [content, setContent] = useState(note?.content ?? '');
  const [positionText, setPositionText] = useState(note?.position?.toString() ?? '');
  /** 필수 칸을 비운 채 저장을 눌렀는지. 그 뒤부터 빈칸을 알려 준다 */
  const [isTried, setIsTried] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');

  const unit = POSITION_UNITS[book.progressUnit];
  const limit = processLimit(book);
  const position = positionText ? Number(positionText) : null;
  const positionError = limit && position !== null && position > limit ? `${limit}${unit}까지 쓸 수 있어요.` : '';
  const isContentMissing = isTried && !content.trim();
  const canSave = !positionError && !isSending;

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSave) return;
    if (!content.trim()) {
      setIsTried(true);
      return processFocusMissing();
    }
    setIsSending(true);
    setMessage('');
    const body = { type, content, position };
    const response = note
      ? await processBookRequest('PATCH', `/${book.id}/notes/${note.id}`, body)
      : await processSend('POST', `/api/books/${book.id}/notes`, {
          // 나중에 올려도 쓴 시각이 남게 한다
          body: { ...body, createdAt: new Date().toISOString() },
          label: `‘${book.title}’ 메모 “${content.trim().slice(0, 30)}”`,
        });
    if (response?.ok) {
      onClose();
      return onChanged({
        text: note ? '바꾼 내용을 저장했어요.' : `메모를 남겼어요.${response.status === 202 ? ` ${PENDING_TEXT}` : ''}`,
      });
    }
    setMessage(
      response?.status === 404
        ? '다른 기기에서 삭제한 메모예요. 내용을 복사한 뒤 창을 닫아 주세요.'
        : '저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.',
    );
    setIsSending(false);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        aria-describedby={undefined}
        onInteractOutside={(event) => {
          // 쓰던 글이 바깥을 잘못 눌러 사라지지 않게 한다
          if (content !== (note?.content ?? '')) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (processIsSaveKey(event)) void handleSubmit();
        }}
      >
        <div className="min-w-0">
          <SheetTitle>{note ? '메모 수정' : '메모 추가'}</SheetTitle>
          <p className="truncate text-muted-foreground">{book.title}</p>
        </div>
        <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
          <fieldset className="grid grid-cols-2 gap-1">
            <legend className="sr-only">메모 종류</legend>
            {NOTE_TYPES.map(({ value, label }) => (
              <label key={value} className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="note-type"
                  className="sr-only"
                  checked={type === value}
                  onChange={() => setType(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-1">
            <Textarea
              autoFocus
              aria-label="내용"
              aria-invalid={isContentMissing || undefined}
              aria-describedby="note-content-error"
              placeholder={type === 'QUOTE' ? '기억하고 싶은 문장' : '읽으면서 든 생각'}
              maxLength={MAX_CONTENT_LENGTH}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className="max-h-[40dvh] min-h-32"
            />
            <FieldError id="note-content-error" text={isContentMissing && '내용을 입력해 주세요.'} />
          </div>
          <div className="grid gap-1">
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground">위치 (선택)</span>
              <Input
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={!!positionError || undefined}
                value={positionText}
                onChange={(event) => processIsPositionText(event.target.value) && setPositionText(event.target.value)}
                className="w-24 tabular-nums"
              />
              {unit}
            </label>
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {positionError}
            </p>
          </div>
          <p role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              닫기
            </Button>
            <Button type="submit" disabled={!canSave} aria-keyshortcuts={SAVE_KEYS}>
              {note ? '바꾼 내용 저장' : '메모 저장'}
              <SaveShortcut />
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
