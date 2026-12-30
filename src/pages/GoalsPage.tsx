import { Trophy } from 'lucide-react';
import { activeGoalFor } from '../features/goals/model/goals.ts';
import { activeGoals, reachedDate, reachedGoals } from '../features/goals/model/progress.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { links } from '../lib/routes.ts';
import FirstGoal from '../features/goals/components/FirstGoal.tsx';
import GoalCard from '../features/goals/components/GoalCard.tsx';
import PageHeader from '../components/PageHeader.tsx';
import Panel from '../components/Panel.tsx';
import { Button } from '../components/ui/button.tsx';
import type { PageProps } from './props.ts';

/** Every goal: the ones being worked on, soonest first, then the ones reached. */
export default function GoalsPage({ account, progress, actions }: PageProps) {
  const active = activeGoals(progress);
  const reached = reachedGoals(progress);
  if (!progress.length) return <FirstGoal account={account} actions={actions} />;
  return (
    <>
      <PageHeader title="Goals" sub={`${active.length} active, ${reached.length} reached`} />
      <div className="grid gap-4 md:grid-cols-2">{active.map((p) => <GoalCard key={p.goal.id} {...p} />)}</div>
      {reached.length > 0 && (
        <Panel title="Reached">
          <ul className="-mb-2 divide-y">
            {reached.map((p) => (
              <li key={p.goal.id} className="flex flex-wrap items-center gap-3 py-3">
                <Trophy className="size-5 shrink-0 text-good" aria-hidden="true" />
                <a href={links.goal(p.goal)} className="flex-1 hover:underline">
                  <span className="block font-medium">{p.goal.title}: {fmt(p.goal.target, p.goal.metric)}</span>
                  <span className="block text-sm text-muted-foreground">Reached {niceDate(reachedDate(p))}</span>
                </a>
                {!activeGoalFor(active.map((a) => a.goal), p.goal) && (
                  <Button variant="outline" onClick={() => actions.newGoal({ exerciseId: p.goal.exerciseId, metric: p.goal.metric })}>Set the next one</Button>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
