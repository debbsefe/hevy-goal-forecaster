import { METRICS } from '../lib/forecast/index.ts';
import { lastWorkout, type LoadedGoal } from '../lib/progress.ts';
import { fmt, fmtChange, niceDate } from '../lib/format.ts';
import Panel from './Panel.tsx';

/** Did the last session move your goals? */
export default function LastWorkout({ goals }: { goals: LoadedGoal[] }) {
  const last = lastWorkout(goals);
  if (!last) return null;
  return (
    <Panel strong title="Your last workout" aside={<span className="text-sm opacity-70">{niceDate(last.date)}</span>}>
      <ul className="grid gap-4">
        {last.items.map(({ goal, value, change }) => {
          const moved = change === null ? 0 : METRICS[goal.metric].round(change);
          return (
            <li key={goal.id}>
              <span className="block text-sm opacity-70">{goal.title}</span>
              <span className="block text-2xl font-semibold tracking-tight tabular-nums">{fmt(METRICS[goal.metric].round(value), goal.metric)}</span>
              <span className="block text-sm opacity-70">
                {change === null ? 'Your first one'
                  : moved > 0 ? `${fmtChange(change, goal.metric)} on your recent best`
                  : moved < 0 ? `${fmtChange(change, goal.metric)} from your recent best`
                  : 'Same as your recent best'}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
