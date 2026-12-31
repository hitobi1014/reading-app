import { useEffect } from 'react';
import { isMac } from '@/components/SaveShortcut';

/** 한 글자 단축키. 키는 글자가 아니라 자판의 자리(event.code)라서 한글 입력 상태에서도 눌린다. Shift와 함께 누르는 것은 앞에 'Shift+'를 붙인다 */
export const useShortcuts = (actions: Record<string, () => void>) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { target } = event;
      // 할 일을 끌어 옮기는 중의 화살표처럼 다른 곳에서 이미 쓴 키는 건드리지 않는다
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.matches('textarea, [role=combobox], [role=listbox], [role=listbox] *, input:not([type=checkbox], [type=radio])') ||
          // 라디오 버튼은 화살표로 고른다
          (event.code.startsWith('Arrow') && target.matches('[type=radio]')))
      )
        return;
      // 저절로 뜨는 사용 방법 말풍선도 role이 dialog라, 대화상자와 바텀시트만 본다
      if (document.querySelector('[data-slot=dialog-content], [data-slot=sheet-content]')) return;
      const action = actions[`${event.shiftKey ? 'Shift+' : ''}${event.code}`];
      if (!action) return;
      // 옮겨 간 화면의 입력 칸에 누른 글자가 들어가지 않게 한다
      event.preventDefault();
      action();
    };
    addEventListener('keydown', handleKeyDown);
    return () => removeEventListener('keydown', handleKeyDown);
  });
};

export const processIsMenuKey = (event: KeyboardEvent) =>
  event.code === 'KeyK' && (isMac ? event.metaKey : event.ctrlKey) && !event.shiftKey && !event.altKey;
