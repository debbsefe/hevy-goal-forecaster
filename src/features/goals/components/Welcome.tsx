import type { User } from '../../../../shared/api.ts';
import { links } from '../../../lib/routes.ts';
import { weekSummary, type LoadedGoal } from '../model/progress.ts';
import Avatar from '../../account/components/Avatar.tsx';

/** Hello, and how the goals and this week are going in one line. The picture and name open the account. */
export default function Welcome({ user, goals }: { user: User | null; goals: LoadedGoal[] }) {
  const { onPace, weeks, done } = weekSummary(goals);
  const summary = [
    goals.length > 0 && `${onPace} of ${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} on pace`,
    weeks > 0 && `${done} of ${weeks} weekly ${weeks === 1 ? 'target' : 'targets'} done`,
  ].filter(Boolean);
  const hello = <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">Hello{user && `, ${user.username}`}</h1>;
  return (
    <div className="flex items-center gap-4 pb-2">
      {user && <a href={links.settings} tabIndex={-1} aria-hidden="true"><Avatar user={user} className="size-14 text-xl" /></a>}
      <div className="min-w-0">
        {user ? <a href={links.settings} className="block rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{hello}</a> : hello}
        {summary.length > 0 && <p className="text-sm text-muted-foreground sm:text-base">{summary.join(' · ')}</p>}
      </div>
    </div>
  );
}
