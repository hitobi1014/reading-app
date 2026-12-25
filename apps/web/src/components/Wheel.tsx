import { type PointerEvent, useEffect, useId, useLayoutEffect, useRef } from 'react';

type Props = {
  label: string;
  options: { value: string | number; label: string }[];
  /** 고른 항목의 순서 */
  index: number;
  onChange: (index: number) => void;
};

const ROW = 36;

/** 돌려서 고르는 휠. 터치, 트랙패드, 방향키는 브라우저의 스크롤을 그대로 쓴다 */
export const Wheel = ({ label, options, index, onChange }: Props) => {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const isDragged = useRef(false);

  const processIndex = () =>
    Math.min(options.length - 1, Math.max(0, Math.round((listRef.current?.scrollTop ?? 0) / ROW)));

  useLayoutEffect(() => {
    listRef.current?.scrollTo({ top: index * ROW, behavior: 'instant' });
    // 처음 열 때만 맞춘다. 그 뒤에는 돌린 자리가 값이 된다
  }, []);

  // 2월 31일처럼 고를 수 없는 값에 멈추면 고를 수 있는 값으로 되돌린다
  useEffect(() => {
    const timer = setTimeout(() => {
      if (processIndex() !== index) listRef.current?.scrollTo({ top: index * ROW });
    }, 200);
    return () => clearTimeout(timer);
  });

  const handleScroll = () => {
    const next = processIndex();
    if (next !== index) onChange(next);
  };

  // 마우스로는 스크롤 영역을 끌 수 없어서 직접 움직인다
  const handleDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.buttons !== 1 || !event.movementY) return;
    isDragged.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.scrollSnapType = 'none';
    event.currentTarget.scrollBy({ top: -event.movementY, behavior: 'instant' });
  };

  const handleDragEnd = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.scrollSnapType = '';
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      aria-activedescendant={`${id}-${index}`}
      tabIndex={0}
      onScroll={handleScroll}
      onPointerDown={() => (isDragged.current = false)}
      onPointerMove={handleDrag}
      onLostPointerCapture={handleDragEnd}
      className="wheel"
    >
      {options.map((option, optionIndex) => (
        <div
          key={option.value}
          id={`${id}-${optionIndex}`}
          role="option"
          aria-selected={optionIndex === index}
          onClick={() => !isDragged.current && listRef.current?.scrollTo({ top: optionIndex * ROW })}
          className="wheel-option"
        >
          {option.label}
        </div>
      ))}
    </div>
  );
};
