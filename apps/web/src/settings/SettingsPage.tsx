import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import type { Me } from '@/App';
import { AccountSettings } from './AccountSettings';
import { PushSettings } from './PushSettings';
import { ThemeSettings } from './ThemeSettings';
import { UpdateSettings } from './UpdateSettings';

type Props = { me: Me; onChange: (change: Partial<Me>) => void; onLogout: (message: string) => void };

/** 설정은 묶음마다 카드 하나다. 새 묶음은 이 폴더에 카드를 만들어 아래에 더한다 */
export const SettingsPage = ({ me, onChange, onLogout }: Props) => (
  <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 lg:px-8">
    <div>
      {/* PC에서는 왼쪽 메뉴로 바로 들어온다 */}
      <Link to="/me" className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground md:hidden">
        <ChevronLeft aria-hidden="true" />
        프로필
      </Link>
      <h1 className="text-3xl">설정</h1>
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ThemeSettings theme={me} onChange={onChange} />
      <PushSettings />
      <AccountSettings me={me} onNicknameChange={(nickname) => onChange({ nickname })} onLogout={onLogout} />
      <UpdateSettings />
    </div>
  </div>
);
