import type { ReactNode } from 'react';
import { House, Plus, Settings, Target } from 'lucide-react';
import { links, type Route } from '../lib/routes.ts';
import { Button } from './ui/button.tsx';

const NAV = [
  { page: 'home', label: 'Home', href: links.home, icon: House },
  { page: 'goals', label: 'Goals', href: links.goals, icon: Target },
  { page: 'settings', label: 'Settings', href: links.settings, icon: Settings },
] as const;

/** Navigation around every signed-in page: along the top, or along the bottom on a phone. */
export default function AppShell({ route, onNewGoal, children }: { route: Route; onNewGoal: () => void; children: ReactNode }) {
  const current = route.page === 'goal' ? 'goals' : route.page;
  return (
    <div className="min-h-dvh pb-24 sm:pb-12">
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4">
        <a href={links.home} className="font-semibold tracking-tight sm:w-40">Goal forecaster</a>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t bg-card pb-[env(safe-area-inset-bottom)] sm:static sm:flex sm:gap-1 sm:border-0 sm:bg-transparent sm:pb-0">
          {NAV.map(({ page, label, href, icon: Icon }) => (
            <a key={page} href={href} aria-current={page === current ? 'page' : undefined}
              className="flex flex-col items-center gap-1 py-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground sm:rounded-full sm:px-4 sm:py-1.5 sm:text-sm sm:aria-[current]:bg-secondary">
              <Icon className="size-5 sm:hidden" aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
        <div className="flex justify-end sm:w-40"><Button onClick={onNewGoal}><Plus aria-hidden="true" />New goal</Button></div>
      </header>
      <main className="mx-auto grid max-w-4xl gap-4 px-4 pt-4">{children}</main>
    </div>
  );
}
