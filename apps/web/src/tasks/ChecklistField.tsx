import { type KeyboardEvent, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ChecklistItem } from './task';

type Props = { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void };

const MAX_COUNT = 30;

/** 할 일 창에서 체크리스트를 쓰는 칸 */
export const ChecklistField = ({ items, onChange }: Props) => {
  const list = useRef<HTMLUListElement>(null);

  const processFocus = (index: number) =>
    // 새 칸이 화면에 생긴 뒤에 초점을 옮긴다
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLInputElement>('input[type=text]')[index]?.focus());

  const handleAdd = (index: number) => {
    if (items.length >= MAX_COUNT) return;
    onChange(items.toSpliced(index, 0, { title: '', isDone: false }));
    processFocus(index);
  };

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    // 한글을 조합하는 중의 Enter는 글자를 확정하는 키다
    if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      // 비어 있는 칸에서는 빈 칸을 또 만들지 않는다
      if (items[index].title.trim()) handleAdd(index + 1);
    } else if (event.key === 'Backspace' && !items[index].title) {
      event.preventDefault();
      onChange(items.toSpliced(index, 1));
      processFocus(Math.max(index - 1, 0));
    }
  };

  return (
    <div className="grid gap-1">
      {items.length > 0 && (
        <ul ref={list} aria-label="체크리스트" className="divide-y rounded-md border border-input bg-card">
          {items.map((item, index) => {
            const name = item.title || `${index + 1}번째 항목`;
            return (
              <li key={index} className="flex focus-within:bg-accent/50">
                <label className="grid w-12 shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`${name} 끝내기`}
                    checked={item.isDone}
                    onChange={() => onChange(items.with(index, { ...item, isDone: !item.isDone }))}
                    className="size-5 cursor-pointer accent-primary outline-offset-2 outline-ring focus-visible:outline-3"
                  />
                </label>
                <input
                  type="text"
                  aria-label={`체크리스트 ${index + 1}번째 항목`}
                  placeholder="작은 일"
                  value={item.title}
                  maxLength={100}
                  autoComplete="off"
                  enterKeyHint="next"
                  onChange={(event) => onChange(items.with(index, { ...item, title: event.target.value }))}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                  className={`h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground ${item.isDone ? 'text-muted-foreground line-through' : ''}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-12 shrink-0 text-muted-foreground"
                  aria-label={`${name} 빼기`}
                  onClick={() => onChange(items.toSpliced(index, 1))}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {items.length < MAX_COUNT && (
        <Button
          type="button"
          variant="ghost"
          className="justify-self-start px-3 text-muted-foreground"
          onClick={() => handleAdd(items.length)}
        >
          <Plus aria-hidden="true" />
          {items.length ? '항목 추가' : '체크리스트 추가'}
        </Button>
      )}
    </div>
  );
};
