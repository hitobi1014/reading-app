import { useLevel } from '@/level/useLevel';
import { Raccoon } from '@/Raccoon';

/** 막대가 다 찬 뒤 알림 뒤에서 고개를 내미는 단추 */
export const NoticeRaccoon = () => {
  const { level } = useLevel();
  return (
    <span aria-hidden="true" className="pointer-events-none absolute right-4 bottom-full overflow-hidden">
      <Raccoon
        level={level?.level}
        isHappy
        className="block h-24 animate-in delay-700 duration-300 ease-out fill-mode-backwards fade-in slide-in-from-bottom-full"
      />
    </span>
  );
};
