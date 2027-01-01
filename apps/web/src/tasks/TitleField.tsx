import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Flag, Hash, Plus } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { processMatch } from '@/search/initials';
import { PRIORITIES, processTagOptions } from './task';

type Props = {
  title: string;
  allTags: string[];
  tags: string[];
  /** 비운 채 저장을 눌렀다 */
  isMissing?: boolean;
  placeholder?: string;
  className?: string;
  onChange: (title: string) => void;
  onPriority: (priority: number) => void;
  onTag: (name: string) => void;
  /** 제목을 다 쓰고 Enter를 누르면 부른다 */
  onEnter: () => void;
};

type Option = { key: string; content: ReactNode; onPick: () => void };

export const TitleField = ({ title, allTags, tags, isMissing, placeholder = '할 일', className = '', onChange, onPriority, onTag, onEnter }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const isEnterWaiting = useRef(false);
  const [caret, setCaret] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isClosed, setIsClosed] = useState(true);

  // "축하해!"처럼 글자에 붙은 기호는 그냥 글자로 둔다
  const [, , symbol, query] = title.slice(0, caret).match(/(^|\s)([!#])([^\s!#]*)$/) ?? [];

  const processOptions = (): Option[] => {
    if (symbol === '!') {
      // !1, !p1, !급함처럼 이어서 쓰면 목록을 좁힌다
      const matches = PRIORITIES.filter(({ label, text }) => processMatch(`${label} ${text}`, query));
      return matches.map(({ value, label, text, color }) => ({
        key: label,
        content: (
          <>
            <Flag aria-hidden="true" className={`size-4 shrink-0 fill-current ${color}`} />
            {label} {text}
          </>
        ),
        onPick: () => onPriority(value),
      }));
    }
    if (symbol !== '#') return [];
    const { matches, newName } = processTagOptions(allTags, tags, query.slice(0, 30));
    const options = matches.map((name) => ({
      key: name,
      content: (
        <>
          <Hash aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{name}</span>
        </>
      ),
      onPick: () => onTag(name),
    }));
    if (!newName) return options;
    const newOption = {
      key: `새 태그 ${newName}`,
      content: (
        <>
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">새 태그 ‘{newName}’ 만들기</span>
        </>
      ),
      onPick: () => onTag(newName),
    };
    return [...options, newOption];
  };

  const options = processOptions();
  const isOpen = !isClosed && !!symbol && (options.length > 0 || (symbol === '#' && !query));

  useEffect(() => {
    list.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handlePick = ({ onPick }: Option) => {
    const start = caret - query.length - 1;
    onPick();
    onChange(title.slice(0, start) + title.slice(caret).trimStart());
    setIsClosed(true);
    setCaret(start);
    // 값을 바꾸면 커서가 끝으로 가므로, 화면에 반영된 뒤 고르던 자리로 되돌린다
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(start, start);
    });
  };

  const handleEnter = () => {
    if (isOpen && options.length) handlePick(options[activeIndex]);
    else onEnter();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey) return;
    // 한글을 조합하는 중에 초점을 옮기면 마지막 글자가 따라가므로, 글자가 확정된 뒤 키를 뗄 때 처리한다
    isEnterWaiting.current = event.key === 'Enter' && event.nativeEvent.isComposing;
    if (event.nativeEvent.isComposing) return;
    // ‘할 일 추가’ 버튼을 누른 Enter를 떼기 전에 창이 열리면, 이어진 Enter가 설명으로 넘기지 않게 한다
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    if (event.key === 'Enter') handleEnter();
    else if (!isOpen || !options.length) return;
    else if (event.key === 'ArrowDown') setActiveIndex((activeIndex + 1) % options.length);
    else if (event.key === 'ArrowUp') setActiveIndex((activeIndex - 1 + options.length) % options.length);
    else if (event.key === 'Tab') handlePick(options[activeIndex]);
    else return;
    event.preventDefault();
  };

  const handleKeyUp = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !isEnterWaiting.current) return;
    isEnterWaiting.current = false;
    handleEnter();
  };

  return (
    <Popover open={isOpen} onOpenChange={() => setIsClosed(true)}>
      <PopoverAnchor asChild>
        <input
          ref={input}
          aria-label="할 일"
          aria-invalid={isMissing || undefined}
          aria-describedby="title-error"
          placeholder={placeholder}
          value={title}
          onChange={(event) => {
            onChange(event.target.value);
            setCaret(event.target.selectionStart ?? 0);
            setActiveIndex(0);
            setIsClosed(false);
          }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
          onBlur={() => setIsClosed(true)}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="next"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls="title-options"
          aria-activedescendant={isOpen && options.length ? `title-option-${activeIndex}` : undefined}
          className={`h-12 min-w-0 border-b-2 border-transparent bg-transparent outline-none placeholder:text-muted-foreground aria-invalid:border-destructive ${className}`}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="max-h-64 p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        // 글을 쓰는 칸은 목록 밖에 있으므로, 그 칸을 눌러도 목록을 닫지 않는다
        onInteractOutside={(event) => event.target === input.current && event.preventDefault()}
      >
        {options.length > 0 ? (
          <ul ref={list} id="title-options" role="listbox" aria-label={symbol === '!' ? '중요도' : '태그'}>
            {options.map((option, index) => (
              <li
                key={option.key}
                id={`title-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                // 누르는 동안 제목 칸의 초점이 풀려 목록이 닫히는 것을 막는다
                onPointerDown={(event) => event.preventDefault()}
                onMouseDown={(event) => event.preventDefault()}
                onPointerMove={() => setActiveIndex(index)}
                onClick={() => handlePick(option)}
                className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md px-3 aria-selected:bg-accent"
              >
                {option.content}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-3 text-sm text-muted-foreground"># 뒤에 이름을 이어서 쓰면 새 태그를 만들 수 있어요.</p>
        )}
      </PopoverContent>
    </Popover>
  );
};
