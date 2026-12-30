// The plan for a goal: the road from its start to its target, cut into weekly targets.
// A saved goal's road is fixed (its start is saved), so a week's target can be met and ticked off.
import { deadlineEnd, localDate, WEEK, weekEnd, weekStart } from './dates.ts';
import { METRICS, shownLevel } from './metrics.ts';
import { gainCurve } from './trend.ts';
import type { Checkpoint, GoalInput, Metric, Path, Point, Tracking, WeekTarget } from './types.ts';

const MAX_ROWS = 26;

/** From where the goal started; for one not saved yet, from today's level. */
export function pathFor(current: number, goal: GoalInput, now: number): Path {
  const saved = goal.createdAt != null && goal.baseline != null;
  return {
    from: saved ? goal.baseline! : current,
    start: saved ? goal.planFrom ?? goal.createdAt! : now,
    to: goal.target,
    end: deadlineEnd(goal.deadline),
  };
}

/** The planned level at a moment, along the slowing curve. */
export function valueAt({ from, start, to, end }: Path, t: number) {
  if (t >= end || end <= start) return to;
  if (t <= start) return from;
  return from + (to - from) * (gainCurve((t - start) / WEEK) / gainCurve((end - start) / WEEK));
}

/** False when the start is already at the goal, which only an estimate can be: no road to follow. */
export const hasRoad = (path: Path) => path.from < path.to;

const isOver = (path: Path, now: number) => now >= path.end || !hasRoad(path);

/** A target for the end of each week from this one on (at most ~26), ending exactly on the goal. */
export function checkpoints(path: Path, metric: Metric, now: number): Checkpoint[] {
  if (isOver(path, now)) return [];
  const { plan } = METRICS[metric];
  const step = Math.max(1, Math.ceil((path.end - now) / WEEK / MAX_ROWS));
  const rows: Checkpoint[] = [];
  const add = (week: number, t: number) => {
    const value = valueAt(path, t);
    rows.push({ week, date: localDate(t), value: shownLevel(value, metric), plan: plan(value) });
  };
  let week = step;
  for (; weekEnd(now, week - 1) < path.end; week += step) add(week, weekEnd(now, week - 1));
  add(week, path.end);
  return rows;
}

/** This calendar week's target, ticked off by any logged set that meets it. */
export function weekTarget(path: Path, metric: Metric, sessions: Point[], now: number): WeekTarget | null {
  if (isOver(path, now)) return null;
  const { plan, doneAt } = METRICS[metric];
  // Targets that rise from next week leave this week at the start level, even if the deadline comes first.
  const value = path.start >= weekEnd(now) ? path.from : valueAt(path, weekEnd(now));
  const needed = doneAt(value) - 1e-9; // Epley sums aren't exact
  const done = sessions.some((s) => s.t >= weekStart(now) && s.value >= needed);
  return { value: shownLevel(value, metric), plan: plan(value), done };
}

/** For a saved goal: ahead of, on, or behind the path planned when it was saved? */
export function tracking(current: number, goal: GoalInput, now: number): Tracking | null {
  if (!goal.createdAt || goal.baseline == null) return null;
  const path = pathFor(current, goal, now);
  const elapsed = (now - path.start) / WEEK;
  if (!hasRoad(path)) return null;
  if (path.end <= path.start || elapsed < 0.5) return null;
  const { onPathMargin } = METRICS[goal.metric];
  const expected = valueAt(path, now);
  const margin = onPathMargin(expected);
  const status = current >= expected + margin ? 'ahead' : current <= expected - margin ? 'behind' : 'on-path';
  return { expected: shownLevel(expected, goal.metric), status, weeksIn: Math.floor(elapsed) };
}
