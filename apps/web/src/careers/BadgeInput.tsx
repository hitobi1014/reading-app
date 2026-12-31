import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { processMatch } from '@/search/initials';

type Props = {
  label: string;
  names: string[];
  /** 전에 쓴 이름. 쓰는 동안 추천하고, 대소문자가 달라도 이것으로 맞춘다 */
  known?: string[];
  placeholder?: string;
  /** 쓰다 만 글자가 있는지. 저장할 때 함께 넣도록 바깥에 둔다 */
  text: string;
  onText: (text: string) => void;
  onChange: (names: string[]) => void;
};

const MAX_LENGTH = 50;
const MAX_COUNT = 30;
const MAX_OPTIONS = 5;

const processIsSame = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** 쉼표로 나눈 이름을 뒤에 더한다. 이미 있는 것은 건너뛴다 */
export const processAddNames = (names: string[], text: string, known: string[] = []) => {
  const added = [...names];
  for (const part of text.split(/[,\n]/)) {
    const name = part.trim().replace(/\s+/g, ' ').slice(0, MAX_LENGTH);
    if (!name || added.length >= MAX_COUNT || added.some((item) => processIsSame(item, name))) continue;
    added.push(known.find((item) => processIsSame(item, name)) ?? name);
  }
  return added;
};

/** 기술처럼 정해진 이름을 하나씩 이어 쓰는 칸. 쓴 것은 뱃지가 된다 */
export const BadgeInput = ({ label, names, known = [], placeholder, text, onText, onChange }: Props) => {
  const id = useId();
  const [isFocused, setIsFocused] = useState(false);
  const word = text.trim();
  /** 추천 가운데 Tab이나 Enter로 넣을 것의 순서 */
  const [picked, setPicked] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  /** 한글을 조합하는 중에 Tab이나 Enter를 눌렀는지 */
  const isWaiting = useRef(false);
  const isFull = names.length >= MAX_COUNT;
  const rest = known.filter((name) => !names.some((item) => processIsSame(item, name)));
  const processStarts = (name: string) => name.toLowerCase().startsWith(word.toLowerCase());
  const matches = word
    ? rest
        .filter((name) => processMatch(name, word))
        .sort((a, b) => Number(processIsSame(b, word)) - Number(processIsSame(a, word)) || Number(processStarts(b)) - Number(processStarts(a)))
        .slice(0, MAX_OPTIONS)
    : [];
  const isNew = !!word && ![...known, ...names].some((name) => processIsSame(name, word));
  const added = isNew ? [{ name: word, note: '새로 추가' }] : [];
  const found = matches.map((name) => ({ name, note: '전에 쓴 것' }));
  // 쓴 글자로 시작하는 것이 있으면 그것을, 없으면 쓴 그대로를 먼저 권한다
  const options = matches.some(processStarts) ? [...found, ...added] : [...added, ...found];

  const handleAdd = (value: string) => {
    setPicked(0);
    onChange(processAddNames(names, value, known));
    onText('');
  };

  const handleText = (value: string) => {
    setPicked(0);
    if (!/[,\n]/.test(value)) return onText(value);
    const parts = value.split(/[,\n]/);
    // 마지막 쉼표 뒤는 아직 쓰는 중이다
    onText(parts.pop()!.trimStart());
    onChange(processAddNames(names, parts.join(','), known));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const isAdding = event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey);
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.nativeEvent.isComposing) {
      // 조합하던 글자가 정해진 뒤에 넣어야 마지막 글자가 잘리거나 두 번 들어가지 않는다
      isWaiting.current = event.code === 'Tab' || event.code === 'Enter';
      if (isWaiting.current) event.preventDefault();
      return;
    }
    if (event.key === 'Backspace' && !text) return onChange(names.slice(0, -1));
    if (options.length > 1 && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      return setPicked((picked + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
    }
    // 빈칸에서 Tab을 누르면 다음 칸으로 간다
    if (!isAdding || (event.key === 'Tab' && !word)) return;
    event.preventDefault();
    if (word) handleAdd(options[picked]?.name ?? word);
  };

  const handleCompositionEnd = () => {
    if (!isWaiting.current) return;
    isWaiting.current = false;
    setTimeout(() => {
      const value = inputRef.current?.value.trim();
      if (value) handleAdd(value);
    });
  };

  return (
    <div
      className="grid gap-1"
      onFocus={() => setIsFocused(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setIsFocused(false)}
    >
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-md border border-input bg-card p-1.25 has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50">
        {names.map((name) => (
          <span key={name} className="flex min-h-9 max-w-full items-center rounded-md bg-accent pl-2.5 font-medium">
            <span className="min-w-0 wrap-anywhere">{name}</span>
            <button
              type="button"
              // Tab으로 이어 쓸 때 뱃지마다 멈추지 않게 한다. 자판으로는 Backspace로 지운다
              tabIndex={-1}
              aria-label={`${name} 빼기`}
              onClick={() => onChange(names.filter((item) => item !== name))}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </span>
        ))}
        <input
          id={id}
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isFocused && options.length > 0}
          aria-controls={`${id}-options`}
          aria-activedescendant={isFocused && options.length ? `${id}-${picked}` : undefined}
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          aria-describedby={`${id}-hint`}
          placeholder={names.length ? '' : placeholder}
          disabled={isFull}
          value={text}
          onChange={(event) => handleText(event.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionEnd={handleCompositionEnd}
          className="h-9 w-0 min-w-24 flex-1 bg-transparent px-1.5 outline-none placeholder:text-muted-foreground"
        />
      </div>
      {isFocused && options.length > 0 && (
        <div id={`${id}-options`} role="listbox" aria-label={`${label} 추천`} className="grid rounded-md border bg-popover p-1">
          {options.map(({ name, note }, index) => (
            <button
              key={name}
              id={`${id}-${index}`}
              type="button"
              role="option"
              aria-selected={index === picked}
              tabIndex={-1}
              // 누르는 동안 입력 칸에서 초점이 빠져 추천이 먼저 사라지지 않게 한다
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleAdd(name)}
              className="flex min-h-12 items-center justify-between gap-3 rounded-md px-3 text-left hover:bg-accent/50 aria-selected:bg-accent"
            >
              <span className="min-w-0 wrap-anywhere">{name}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{note}</span>
            </button>
          ))}
        </div>
      )}
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {isFull ? (
          `${MAX_COUNT}개까지 넣을 수 있어요.`
        ) : (
          <>
            <span className="pointer-coarse:hidden">쓰고 Tab이나 Enter, 쉼표를 누르면 이어서 추가돼요.</span>
            <span className="pointer-fine:hidden">쓰고 쉼표나 완료를 누르면 이어서 추가돼요.</span>
          </>
        )}
      </p>
    </div>
  );
};
