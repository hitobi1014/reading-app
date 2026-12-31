import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { LIST_CLASS } from '@/components/list';
import { processPlainText } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { processCancel } from '@/offline';
import type { NoticeContent } from '@/tasks/Notice';
import { type BookDetail, type Note, NOTE_TYPES, POSITION_UNITS, processBookRequest } from './book';
import { NoteSheet } from './NoteSheet';

type Props = {
  book: BookDetail;
  /** 메모를 바꾸려고 한 뒤에 부른다. 새로 불러오고 결과를 알려야 한다 */
  onChanged: (notice: NoticeContent) => void;
};

const timeFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long', timeStyle: 'short' });

const RECENT_COUNT = 5;

export const Notes = ({ book, onChanged }: Props) => {
  const { id, notes, progressUnit } = book;
  const [isAllShown, setIsAllShown] = useState(false);
  /** 열려 있는 메모 창. 고칠 메모가 있으면 그 메모 */
  const [writing, setWriting] = useState<{ note?: Note } | null>(null);

  const handleDelete = async ({ id: noteId, ...note }: Note) => {
    if (processCancel(noteId)) return onChanged({ text: '메모를 지웠어요.' });
    const response = await processBookRequest('DELETE', `/${id}/notes/${noteId}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && response?.status !== 404) {
      return onChanged({ text: '지우지 못했어요. 연결을 확인하고 다시 눌러 주세요.' });
    }
    onChanged({
      text: '메모를 지웠어요.',
      onUndo: async () => {
        const undone = await processBookRequest('POST', `/${id}/notes`, note);
        onChanged({ text: undone?.ok ? '메모를 되돌렸어요.' : '되돌리지 못했어요. 연결을 확인하고 다시 써 주세요.' });
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>메모{notes.length > 0 && ` ${notes.length}개`}</CardTitle>
        <Button type="button" variant="outline" onClick={() => setWriting({})}>
          메모 추가
        </Button>
      </CardHeader>
      <CardContent>
        {notes.length > 0 ? (
          <ul className={LIST_CLASS}>
            {notes.slice(0, isAllShown ? undefined : RECENT_COUNT).map((note) => (
              <li key={note.id} className="flex items-start pr-1">
                <button
                  type="button"
                  onClick={() => setWriting({ note })}
                  className="grid min-w-0 flex-1 gap-2 px-4 py-3 text-left outline-ring hover:bg-accent/50 focus-visible:outline-3"
                >
                  <span
                    className={`line-clamp-6 wrap-anywhere whitespace-pre-wrap ${note.type === 'QUOTE' ? 'border-l-2 border-primary pl-3' : ''}`}
                  >
                    {processPlainText(note.content)}
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
                    <span>{NOTE_TYPES.find(({ value }) => value === note.type)!.label}</span>
                    {note.position !== null && (
                      <span>
                        {note.position}
                        {POSITION_UNITS[progressUnit]}
                      </span>
                    )}
                    <span>{timeFormat.format(new Date(note.createdAt))}</span>
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  aria-label={`‘${processPlainText(note.content).slice(0, 20)}’ 메모 지우기`}
                  onClick={() => handleDelete(note)}
                >
                  <Trash2 aria-hidden="true" className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">기억하고 싶은 문장이나 떠오른 생각을 남겨 보세요.</p>
        )}
        {!isAllShown && notes.length > RECENT_COUNT && (
          <Button type="button" variant="ghost" onClick={() => setIsAllShown(true)}>
            메모 {notes.length}개 모두 보기
          </Button>
        )}
      </CardContent>
      {writing && <NoteSheet book={book} note={writing.note} onClose={() => setWriting(null)} onChanged={onChanged} />}
    </Card>
  );
};
