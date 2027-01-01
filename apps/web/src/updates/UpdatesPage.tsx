import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { PageLink } from '@/components/PageLink';
import { LIST_CLASS } from '@/components/list';
import { NewDot } from './NewDot';
import { UPDATE_KINDS, UPDATES, useUnreadUpdates } from './updates';

export const UpdatesPage = () => {
  const unread = useUnreadUpdates();
  return (
    <div className="mx-auto grid max-w-2xl gap-4 px-5 py-6">
      <div>
        <Link to="/settings" className="flex min-h-12 items-center gap-1 justify-self-start pr-3 text-muted-foreground">
          <ChevronLeft aria-hidden="true" />
          설정
        </Link>
        <h1 className="text-3xl">업데이트 소식</h1>
      </div>
      <ul className={LIST_CLASS}>
        {UPDATES.map(({ id, version, kind, title }) => (
          <li key={id}>
            <PageLink
              to={`/updates/${id}`}
              className="flex min-h-14 items-center gap-3 px-4 py-3 outline-ring hover:bg-accent/50 focus-visible:outline-3"
            >
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex gap-2 text-sm">
                  <span className={`font-semibold ${UPDATE_KINDS[kind].color}`}>{UPDATE_KINDS[kind].label}</span>
                  <span className="text-muted-foreground tabular-nums">{version}</span>
                </span>
                <span className="font-semibold wrap-anywhere">{title}</span>
              </span>
              {unread.some((update) => update.id === id) && <NewDot />}
              <ChevronRight aria-hidden="true" className="text-muted-foreground" />
            </PageLink>
          </li>
        ))}
      </ul>
    </div>
  );
};
