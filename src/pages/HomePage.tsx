import { activeGoals, isLoaded, needsDecision } from '../lib/progress.ts';
import Decisions from '../components/Decisions.tsx';
import FirstGoal from '../components/FirstGoal.tsx';
import LastWorkout from '../components/LastWorkout.tsx';
import WeekTargets from '../components/WeekTargets.tsx';
import Notice from '../components/Notice.tsx';
import { Skeleton } from '../components/ui/skeleton.tsx';
import type { PageProps } from './props.ts';

/** Home: what to do this week, whether the last workout helped, and goals that need a decision. */
export default function HomePage({ account, progress, actions }: PageProps) {
  const active = activeGoals(progress);
  const loaded = active.filter(isLoaded);
  const failed = active.find((p) => p.error);
  if (progress.some((p) => p.loading)) return <><Skeleton className="h-16 max-w-sm" /><Skeleton className="h-56" /><Skeleton className="h-40" /></>;
  if (!active.length) return <FirstGoal account={account} actions={actions} />;

  const undecided = loaded.filter(needsDecision);
  const onPace = loaded.filter((p) => p.result.verdict === 'on-track').length;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <div className="pb-2">
        <p className="text-sm text-muted-foreground">{today}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{headline(onPace, loaded.length)}</h1>
      </div>
      {failed && <Notice tone="bad">{failed.goal.title}: {failed.error}</Notice>}
      <WeekTargets goals={loaded} />
      <div className={`grid items-start gap-4 ${undecided.length ? 'md:grid-cols-2' : ''}`}>
        <LastWorkout goals={loaded} />
        {undecided.length > 0 && <div className="grid gap-4"><Decisions goals={undecided} actions={actions} /></div>}
      </div>
    </>
  );
}

function headline(onPace: number, total: number) {
  if (total === 0) return 'Your goals';
  if (total === 1) return onPace ? 'Your goal is on pace' : 'Your goal isn’t on pace yet';
  if (onPace === total) return `All ${total} goals on pace`;
  return `${onPace} of ${total} goals on pace`;
}
