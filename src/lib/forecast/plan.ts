// The path to the goal: weekly checkpoints from now, and how a saved goal is tracking against its plan.
import { deadlineEnd, localDate, WEEK } from './dates.ts';
import { METRICS } from './metrics.ts';
import { gainCurve } from './trend.ts';
import type { Checkpoint, GoalInput, Tracking } from './types.ts';

/** Where you'd be after `weeks` of `total`, going from `from` to `to` along the slowing curve. */
const along = (from: number, to: number, weeks: number, total: number) => from + (to - from) * (gainCurve(weeks) / gainCurve(total));

/** Weekly targets from now to the deadline (at most ~26 rows), ending exactly on the target. */
export function checkpoints(current: number, goal: GoalInput, now: number): Checkpoint[] {
  const { round, plan } = METRICS[goal.metric];
  const total = (deadlineEnd(goal.deadline) - now) / WEEK;
  if (total <= 0 || current >= goal.target) return [];
  const n = Math.max(1, Math.ceil(total));
  const step = n > 26 ? Math.ceil(n / 26) : 1;
  const rows: Checkpoint[] = [];
  for (let w = step; w <= n; w += step) {
    const x = Math.min(w, total);
    const value = along(current, goal.target, x, total);
    rows.push({ week: w, date: localDate(now + x * WEEK), value: round(value), plan: plan(value) });
  }
  if (rows.at(-1)?.value !== round(goal.target)) {
    rows.push({ week: n, date: goal.deadline.slice(0, 10), value: round(goal.target), plan: plan(goal.target) });
  }
  return rows;
}

/** For a saved goal: ahead of, on, or behind the path planned when it was saved? */
export function tracking(current: number, goal: GoalInput, now: number): Tracking | null {
  if (!goal.createdAt || goal.baseline == null) return null;
  const total = (deadlineEnd(goal.deadline) - goal.createdAt) / WEEK;
  const elapsed = (now - goal.createdAt) / WEEK;
  if (total <= 0 || elapsed < 0.5) return null;
  const { round, onPathMargin } = METRICS[goal.metric];
  const expected = along(goal.baseline, goal.target, Math.min(elapsed, total), total);
  const margin = onPathMargin(expected);
  const status = current >= expected + margin ? 'ahead' : current <= expected - margin ? 'behind' : 'on-path';
  return { expected: round(expected), status, weeksIn: Math.floor(elapsed) };
}
