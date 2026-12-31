import { useState } from 'react';
import { FindResults } from './FindResults';
import { PlanFindInput } from './PlanFindInput';
import { useTypedQuery } from './useTypedQuery';

/** PC의 플랜 위에 늘 있는 찾기. 결과는 칸 아래에 펼친다. 좁은 화면에서는 돋보기로 여는 PlanFindPage를 쓴다 */
export const PlanFindBox = () => {
  const { text, setText, query } = useTypedQuery();
  const [isOpen, setIsOpen] = useState(false);

  const handlePick = () => {
    setText('');
    setIsOpen(false);
    scrollTo(0, 0);
  };

  return (
    <div
      className="relative ml-auto w-85 max-xl:hidden"
      onFocus={() => setIsOpen(true)}
      onBlur={({ currentTarget, relatedTarget }) => {
        // 할 일을 추가하는 창으로 옮겨 가도 결과를 닫으면 그 창까지 사라진다
        if (currentTarget.contains(relatedTarget) || document.querySelector('[data-slot=dialog-content]')) return;
        setIsOpen(false);
      }}
      onKeyDown={({ key, currentTarget, target }) => {
        if (key === 'Escape' && currentTarget.contains(target as Node)) setIsOpen(false);
      }}
    >
      <PlanFindInput
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIsOpen(true);
        }}
      />
      {isOpen && query && (
        <div
          // 결과를 누르는 동안 칸의 초점이 풀려 먼저 닫히는 것을 막는다
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-14 right-0 z-20 max-h-[calc(100dvh-7rem)] w-110 overflow-y-auto rounded-md border border-input bg-card shadow-lg"
        >
          <FindResults query={query} onPick={handlePick} />
        </div>
      )}
    </div>
  );
};
