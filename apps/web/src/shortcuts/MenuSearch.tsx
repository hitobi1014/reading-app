import { useRef } from 'react';
import { Command, defaultFilter } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { processMatch } from '@/search/initials';
import { Kbd } from './Kbd';
import { ADD_MENUS, PAGE_MENUS } from './menus';

type Props = {
  isAdmin: boolean;
  onMove: (to: string) => void;
  onShowShortcuts: () => void;
  onClose: () => void;
};

// cmdk는 초성을 모르므로, 찾지 못한 말만 초성으로 다시 찾는다
const processScore = (label: string, query: string, keywords: string[] = []) =>
  defaultFilter(label, query, keywords) || Number([label, ...keywords].some((name) => processMatch(name, query)));

const ITEM_CLASS =
  'flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-md px-3 aria-selected:bg-accent aria-selected:text-accent-foreground';

export const MenuSearch = ({ isAdmin, onMove, onShowShortcuts, onClose }: Props) => {
  const isPicked = useRef(false);

  const handlePick = (action: () => void) => {
    isPicked.current = true;
    onClose();
    action();
  };

  const groups = [
    { title: '바로 기록', menus: ADD_MENUS },
    { title: '화면 이동', menus: isAdmin ? [...PAGE_MENUS, { to: '/admin', label: '관리', keywords: ['초대'] }] : PAGE_MENUS },
  ];

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        hasMotion={false}
        className="gap-0 overflow-hidden p-0"
        // 메뉴를 골랐으면 옮겨 간 화면의 입력 칸에서 초점을 빼앗지 않는다
        onCloseAutoFocus={(event) => isPicked.current && event.preventDefault()}
      >
        <DialogTitle className="sr-only">메뉴 검색</DialogTitle>
        <Command label="메뉴 검색" loop filter={processScore} className="min-w-0">
          <div className="flex items-center gap-3 border-b px-4">
            <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <Command.Input placeholder="메뉴 이름" className="h-14 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
            <Kbd>Esc</Kbd>
          </div>
          <Command.List className="max-h-[min(26rem,calc(100dvh-10rem))] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-muted-foreground">
              찾는 메뉴가 없어요. 다른 이름으로 찾아 보세요.
            </Command.Empty>
            {groups.map(({ title, menus }) => (
              <Command.Group
                key={title}
                heading={title}
                className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {menus.map(({ to, label, keywords, keyText }) => (
                  <Command.Item
                    key={to}
                    value={label}
                    keywords={keywords}
                    onSelect={() => handlePick(() => onMove(to))}
                    className={ITEM_CLASS}
                  >
                    {label}
                    {keyText && <Kbd>{keyText}</Kbd>}
                  </Command.Item>
                ))}
                {title === '화면 이동' && (
                  <Command.Item value="단축키 보기" onSelect={() => handlePick(onShowShortcuts)} className={ITEM_CLASS}>
                    단축키 보기
                    <Kbd>?</Kbd>
                  </Command.Item>
                )}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
};
