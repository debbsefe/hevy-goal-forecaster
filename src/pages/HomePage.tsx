import { activeGoals, isLoaded, needsDecision, reachedGoals } from '../features/goals/model/progress.ts';
import Decisions from '../features/goals/components/Decisions.tsx';
import FirstGoal from '../features/goals/components/FirstGoal.tsx';
import GoalCovers from '../features/goals/components/GoalCovers.tsx';
import LastWorkout from '../features/goals/components/LastWorkout.tsx';
import Notice from '../components/Notice.tsx';
import Welcome from '../features/goals/components/Welcome.tsx';
import { Skeleton } from '../components/ui/skeleton.tsx';
import type { PageProps } from './props.ts';

/** Home: each goal with this week's target, then goals that need a decision beside the last workout. */
export default function HomePage({ account, progress, actions }: PageProps) {
  const active = activeGoals(progress);
  const loaded = active.filter(isLoaded);
  const workouts = [...loaded, ...reachedGoals(progress).filter(isLoaded)]; // active first: it's the one shown if both share an exercise
  const failed = active.find((p) => p.error);
  if (progress.some((p) => p.loading)) return <><Skeleton className="h-16 max-w-sm" /><Skeleton className="h-96" /><Skeleton className="h-72" /></>;
  if (!active.length) return <FirstGoal account={account} actions={actions} />;
  return (
    <>
      <Welcome user={account.status?.user ?? null} goals={loaded} />
      {failed && <Notice tone="bad">{failed.goal.title}: {failed.error}</Notice>}
      <GoalCovers goals={active} onNewGoal={() => actions.newGoal()} />
      {workouts.length > 0 && (
        <div className="grid gap-4 pt-2 lg:grid-cols-2">
          {loaded.length > 0 && <Decisions goals={loaded.filter(needsDecision)} />}
          <LastWorkout goals={workouts} />
        </div>
      )}
    </>
  );
}
