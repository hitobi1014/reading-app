import { ChevronRight, Settings } from 'lucide-react';
import { Link } from 'react-router';
import { AdminInvites } from './AdminInvites';
import type { Me } from './App';
import { BookshopScene } from './BookshopScene';

type Props = { me: Me };

export const MePage = ({ me }: Props) => (
  <>
    <BookshopScene />
    <div className="mx-auto grid max-w-2xl gap-10 px-5 py-6">
      <div className="grid gap-4">
        <div>
          <h1 className="text-3xl">{me.nickname} 님</h1>
          {me.role === 'ADMIN' && <p className="text-muted-foreground">관리자로 로그인했어요.</p>}
        </div>
        <Link
          to="/settings"
          onClick={() => scrollTo(0, 0)}
          className="flex min-h-14 items-center gap-3 rounded-md border bg-card px-4 font-semibold outline-ring hover:bg-accent/50 focus-visible:outline-3"
        >
          <Settings aria-hidden="true" className="size-5 text-muted-foreground" />
          <span className="flex-1">설정</span>
          <ChevronRight aria-hidden="true" className="text-muted-foreground" />
        </Link>
      </div>
      {me.role === 'ADMIN' && <AdminInvites />}
    </div>
  </>
);
