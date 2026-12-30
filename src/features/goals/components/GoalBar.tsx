import { shownLevel, type Forecast } from '../../forecast/index.ts';
import { progressShare, shareOfGoal } from '../model/progress.ts';
import type { SavedGoal } from '../model/goals.ts';
import { fmt, fmtCurrent } from '../../../lib/format.ts';
import { Progress } from '../../../components/ui/progress.tsx';

/** How much of the way from the starting level to the target is done, with a mark where the plan says you'd be. */
export default function GoalBar({ goal, result: r }: { goal: SavedGoal; result: Forecast }) {
  const planned = r.tracking?.expected;
  const start = fmt(shownLevel(goal.baseline, goal.metric), goal.metric);
  const label = `${goal.title}: ${fmtCurrent(r)} now, from ${start} to ${fmt(goal.target, goal.metric)}`;
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Progress value={progressShare(goal, r) * 100} aria-label={label} />
        {planned != null && (
          <span aria-hidden="true" className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
            style={{ left: `${shareOfGoal(goal, planned) * 100}%` }} />
        )}
      </div>
      <div className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
        <span>Started at {start}</span>
        {planned != null && <span>Plan for today: {fmt(planned, goal.metric)}</span>}
      </div>
    </div>
  );
}
