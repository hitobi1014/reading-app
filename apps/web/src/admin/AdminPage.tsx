import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { AdminFeedback } from './AdminFeedback';
import { AdminInvites } from './AdminInvites';

type Props = { onNewCountChange: (count: number) => void };

export const AdminPage = ({ onNewCountChange }: Props) => (
  <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-6 lg:px-8">
    <div>
      {/* PC에서는 왼쪽 메뉴로 바로 들어온다 */}
      <Link to="/me" className="inline-flex min-h-12 items-center gap-1 pr-3 text-muted-foreground md:hidden">
        <ChevronLeft aria-hidden="true" />
        프로필
      </Link>
      <h1 className="text-3xl">관리</h1>
    </div>
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <AdminFeedback onNewCountChange={onNewCountChange} />
      <AdminInvites />
    </div>
  </div>
);
