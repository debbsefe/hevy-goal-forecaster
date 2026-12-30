import type { ReactNode } from 'react';
import { House, Plus, Settings, Target } from 'lucide-react';
import type { User } from '../../shared/api.ts';
import { links, type Route } from '../lib/routes.ts';
import Avatar from '../features/account/components/Avatar.tsx';
import { Button } from './ui/button.tsx';

const NAV = [
  { page: 'home', label: 'Home', href: links.home, icon: House },
  { page: 'goals', label: 'Goals', href: links.goals, icon: Target },
  { page: 'settings', label: 'Settings', href: links.settings, icon: Settings },
] as const;

/** Navigation around every signed-in page: a menu down the side, or along the bottom on a phone. */
export default function AppShell({ route, user, onNewGoal, children }: { route: Route; user: User | null; onNewGoal: () => void; children: ReactNode }) {
  const current = route.page === 'goal' ? 'goals' : route.page;
  const wide = route.page === 'home' || route.page === 'goals';
  return (
    <div className="min-h-dvh pb-24 md:pb-12 md:pl-56">
      <header className="flex items-center justify-between gap-4 px-4 py-4 md:fixed md:inset-y-0 md:left-0 md:z-20 md:w-56 md:flex-col md:items-stretch md:justify-start md:gap-5 md:border-r md:px-3 md:py-5">
        <a href={links.home} className="font-semibold tracking-tight md:px-3">Goal forecaster</a>
        <Button className="md:justify-start" onClick={onNewGoal}><Plus aria-hidden="true" />New goal</Button>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex md:flex-1 md:flex-col md:gap-1 md:border-0 md:bg-transparent md:pb-0">
          {NAV.map(({ page, label, href, icon: Icon }) => (
            <a key={page} href={href} aria-current={page === current ? 'page' : undefined}
              className="flex flex-col items-center gap-1 py-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground md:flex-row md:gap-3 md:rounded-lg md:px-3 md:py-2 md:text-sm md:hover:bg-accent md:aria-[current]:bg-accent">
              <Icon className="size-5 md:size-4.5" aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
        {user && (
          <a href={links.settings} className="hidden items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:flex">
            <Avatar user={user} className="size-7 text-xs" />
            <span className="truncate">{user.username}</span>
          </a>
        )}
      </header>
      <main tabIndex={-1} className={`mx-auto outline-none grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pt-2 md:px-8 md:pt-6 ${wide ? 'max-w-6xl' : 'max-w-4xl'}`}>{children}</main>
    </div>
  );
}
