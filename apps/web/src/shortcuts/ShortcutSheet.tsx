import { isMac } from '@/components/SaveShortcut';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Kbd } from './Kbd';
import { ADD_MENUS, PAGE_MENUS } from './menus';

const CONTROL = isMac ? '⌘' : 'Ctrl';

const processRows = (menus: typeof PAGE_MENUS) =>
  menus.flatMap(({ label, keyText }) => (keyText ? [{ label, keys: [keyText] }] : []));

const GROUPS = [
  {
    title: '어디서나',
    rows: [
      { label: '단축키 보기', keys: ['Shift', '?'] },
      { label: '메뉴 검색', keys: [CONTROL, 'K'] },
      { label: '왼쪽 메뉴 접기, 펼치기', keys: [']'] },
      { label: '의견 보내기', keys: ['F'] },
    ],
  },
  { title: '바로 기록', rows: processRows(ADD_MENUS) },
  {
    title: '입력 창',
    rows: [
      { label: '저장', keys: [CONTROL, 'Enter'] },
      { label: '닫기', keys: ['Esc'] },
    ],
  },
  { title: '화면 이동', rows: processRows(PAGE_MENUS) },
  {
    title: '플랜',
    rows: [
      { label: '이전, 다음 기간', keys: ['←', '→'] },
      { label: '이번 주, 이번 달, 올해로', keys: ['T'] },
    ],
  },
];

export const ShortcutSheet = ({ onClose }: { onClose: () => void }) => (
  <Sheet open onOpenChange={onClose}>
    <SheetContent aria-describedby={undefined} className="sm:max-w-2xl">
      <SheetTitle>단축키</SheetTitle>
      <div className="gap-8 sm:columns-2">
        {GROUPS.map(({ title, rows }) => (
          <section key={title} className="mb-5 break-inside-avoid">
            <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{title}</h3>
            <dl>
              {rows.map(({ label, keys }) => (
                <div key={label} className="flex min-h-10 items-center justify-between gap-3 border-b">
                  <dt>{label}</dt>
                  <dd className="flex shrink-0 gap-1">
                    {keys.map((key) => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">글자를 입력하는 중이거나 창이 열려 있을 때는 한 글자 단축키가 동작하지 않아요.</p>
      <Button type="button" variant="outline" onClick={onClose}>
        닫기
      </Button>
    </SheetContent>
  </Sheet>
);
