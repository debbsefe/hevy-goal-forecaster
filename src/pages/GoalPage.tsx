import { ArrowLeft, Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { isLoaded, reachedDate, type LoadedGoal } from '../features/goals/model/progress.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { links } from '../lib/routes.ts';
import Cover from '../features/covers/components/Cover.tsx';
import GoalOptions from '../features/goals/components/GoalOptions.tsx';
import Notice from '../components/Notice.tsx';
import Panel from '../components/Panel.tsx';
import PlanPanel from '../features/goals/components/PlanPanel.tsx';
import ProgressChart from '../features/goals/components/ProgressChart.tsx';
import StatusPill from '../features/goals/components/StatusPill.tsx';
import Tiles from '../features/goals/components/Tiles.tsx';
import { Button } from '../components/ui/button.tsx';
import { Skeleton } from '../components/ui/skeleton.tsx';
import type { GoalActions } from '../features/goals/hooks/useGoalActions.ts';
import type { PageProps } from './props.ts';

/** One goal: where you are, where your pace leads, and what it takes to get there. */
export default function GoalPage({ progress, actions, id }: PageProps & { id: string }) {
  const item = progress.find((p) => p.goal.id === id);
  const back = <a href={links.goals} className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Goals</a>;
  if (!item) return <>{back}<p>This goal isn’t saved in this browser.</p></>;

  const { goal, result, error, loading } = item;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        {back}
        <div className="-mr-3 flex gap-1">
          {!goal.reachedOn && <Button variant="ghost" onClick={() => actions.editGoal(goal)}><Pencil aria-hidden="true" />Change</Button>}
          <Button variant="ghost" onClick={() => actions.removeGoal(goal)}><Trash2 aria-hidden="true" />Remove</Button>
        </div>
      </div>
      <div className="relative isolate flex min-h-60 flex-col justify-end overflow-hidden rounded-xl p-5 text-white sm:min-h-72 sm:p-6">
        <Cover title={goal.title} cover={goal.cover} className="absolute inset-0 -z-20 size-full" />
        <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/25 to-transparent" aria-hidden="true" />
        <Button variant="secondary" size="sm" className="absolute top-4 right-4" onClick={() => actions.chooseCover(goal)}><ImageIcon aria-hidden="true" />Change photo</Button>
        {result && <span className="mb-2 flex w-fit rounded-full bg-card"><StatusPill verdict={result.verdict} tracked /></span>}
        <h1 className="text-3xl font-semibold tracking-tight">{goal.title}</h1>
        <p className="text-white/85">{fmt(goal.target, goal.metric)} by {niceDate(goal.deadline)}</p>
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
      {offTrack && (
        <Panel title={result.verdict === 'missed' ? 'Give it a new date' : 'Change the goal to fit your pace'}>
          <GoalOptions item={item} onChange={actions.changeGoal} onEdit={() => actions.editGoal(goal)} />
        </Panel>
      )}
      <PlanPanel goal={goal} result={result} />
    </>
  );
}
