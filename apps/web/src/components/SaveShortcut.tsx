import type { KeyboardEvent } from 'react';
import { Command } from 'lucide-react';

export const isMac = /Mac/.test(navigator.platform);

export const SAVE_KEYS = isMac ? 'Meta+Enter' : 'Control+Enter';

export const processIsSaveKey = (event: KeyboardEvent) =>
  event.key === 'Enter' && (isMac ? event.metaKey : event.ctrlKey) && !event.repeat;

/** 저장 버튼에 붙이는 단축키 안내. 키보드가 없는 폰에서는 보여 주지 않는다 */
export const SaveShortcut = () => (
  <kbd aria-hidden="true" className="hidden items-center gap-1 font-sans text-sm opacity-80 pointer-fine:inline-flex">
    {isMac ? <Command className="size-3.5" /> : 'Ctrl'} Enter
  </kbd>
);
