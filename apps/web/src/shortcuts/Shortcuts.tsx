import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ADD_MENUS, PAGE_MENUS } from './menus';
import { MenuSearch } from './MenuSearch';
import { ShortcutSheet } from './ShortcutSheet';
import { processIsMenuKey, useShortcuts } from './useShortcuts';

/** 앱 어디서나 쓰는 단축키와, 단축키로 여는 창 */
export const Shortcuts = ({ isAdmin }: { isAdmin: boolean }) => {
  const navigate = useNavigate();
  const [opened, setOpened] = useState<'menu' | 'help' | null>(null);

  const handleMove = (to: string) => {
    scrollTo(0, 0);
    void navigate(to);
  };

  useShortcuts({
    'Shift+Slash': () => setOpened('help'),
    ...Object.fromEntries(
      [...ADD_MENUS, ...PAGE_MENUS].flatMap(({ code, to }) => (code ? [[code, () => handleMove(to)]] : [])),
    ),
  });

  useEffect(() => {
    // 글자를 입력하다가도 열 수 있다. 다른 창이 열려 있으면 쓰던 내용이 사라지지 않게 열지 않는다
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!processIsMenuKey(event)) return;
      // 브라우저의 주소창 검색이 대신 열리지 않게 한다
      event.preventDefault();
      if (event.repeat) return;
      if (opened === 'menu') setOpened(null);
      else if (!document.querySelector('[data-slot=dialog-content], [data-slot=sheet-content]')) setOpened('menu');
    };
    addEventListener('keydown', handleKeyDown);
    return () => removeEventListener('keydown', handleKeyDown);
  }, [opened]);

  return (
    <>
      {opened === 'menu' && (
        <MenuSearch
          isAdmin={isAdmin}
          onMove={handleMove}
          onShowShortcuts={() => setOpened('help')}
          onClose={() => setOpened(null)}
        />
      )}
      {opened === 'help' && <ShortcutSheet onClose={() => setOpened(null)} />}
    </>
  );
};
