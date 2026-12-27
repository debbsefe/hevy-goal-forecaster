import { Circle, CircleCheck } from 'lucide-react';
import type { LoadedGoal } from '../lib/progress.ts';
import { planDetail, planShort } from '../lib/copy.ts';
import { links } from '../lib/routes.ts';
import { PROVIDER } from '../../shared/provider.ts';
import Panel from './Panel.tsx';

/** What to hit this week, across every goal. Items tick themselves off once a logged set meets them. */
export default function WeekTargets({ goals }: { goals: LoadedGoal[] }) {
  const items = goals.flatMap(({ goal, result }) => (result.thisWeek ? [{ goal, week: result.thisWeek }] : []));
  if (!items.length) return null;
  const done = items.filter((i) => i.week.done).length;

  return (
    <Panel title="This week’s targets" aside={<span className="text-sm text-muted-foreground">{done} of {items.length} done</span>}>
      <ul className="-mb-2 divide-y">
        {items.map(({ goal, week }) => (
          <li key={goal.id}>
            <a href={links.goal(goal)} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-accent">
              {week.done
                ? <CircleCheck className="size-5 shrink-0 text-good" aria-label="Done" />
                : <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="To do" />}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{goal.title}</span>
                <span className="block text-sm text-muted-foreground">{week.done ? `Logged in ${PROVIDER}` : planDetail(week.plan)}</span>
              </span>
              <span className={`font-medium whitespace-nowrap tabular-nums ${week.done ? 'text-muted-foreground' : ''}`}>{planShort(week.plan)}</span>
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
