import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { isLoaded, reachedDate, type LoadedGoal } from '../lib/progress.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { links } from '../lib/routes.ts';
import GoalOptions from '../components/GoalOptions.tsx';
import Notice from '../components/Notice.tsx';
import Panel from '../components/Panel.tsx';
import PlanPanel from '../components/PlanPanel.tsx';
import ProgressChart from '../components/ProgressChart.tsx';
import StatusPill from '../components/StatusPill.tsx';
import Tiles from '../components/Tiles.tsx';
import { Button } from '../components/ui/button.tsx';
import { Skeleton } from '../components/ui/skeleton.tsx';
import type { GoalActions, PageProps } from './props.ts';

/** One goal: where you are, where your pace leads, and what it takes to get there. */
export default function GoalPage({ progress, actions, id }: PageProps & { id: string }) {
  const item = progress.find((p) => p.goal.id === id);
  const back = <a href={links.goals} className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Goals</a>;
  if (!item) return <>{back}<p>This goal isn’t saved in this browser.</p></>;

  const { goal, result, error, loading } = item;
  return (
    <>
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{goal.title}</h1>
            {result && <StatusPill verdict={result.verdict} tracked />}
          </div>
          <p className="text-muted-foreground">{fmt(goal.target, goal.metric)} by {niceDate(goal.deadline)}</p>
        </div>
        <div className="-ml-3 flex gap-1 sm:ml-0">
          {!goal.reachedOn && <Button variant="ghost" onClick={() => actions.editGoal(goal)}><Pencil aria-hidden="true" />Change</Button>}
          <Button variant="ghost" onClick={() => actions.removeGoal(goal)}><Trash2 aria-hidden="true" />Remove</Button>
        </div>
      </div>
      {loading && <><Skeleton className="h-28" /><Skeleton className="h-80" /></>}
      {error && <Notice tone="bad">{error}</Notice>}
      {isLoaded(item) && <Details item={item} actions={actions} />}
    </>
  );
}

function Details({ item, actions }: { item: LoadedGoal; actions: GoalActions }) {
  const { goal, result } = item;
  const offTrack = result.verdict !== 'on-track' && result.verdict !== 'achieved';
  return (
    <>
      {result.verdict === 'achieved' && <Notice tone="good">You reached this goal on {niceDate(reachedDate(item))}.</Notice>}
      <Tiles goal={goal} result={result} />
      <ProgressChart goal={goal} result={result} />
      <PlanPanel goal={goal} result={result} />
      {offTrack && (
        <Panel title={result.verdict === 'missed' ? 'Give it a new date' : 'Or change the goal'}>
          <GoalOptions item={item} onChange={actions.changeGoal} onEdit={() => actions.editGoal(goal)} />
        </Panel>
      )}
    </>
  );
}
