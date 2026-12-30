// What Home shows, worked out from every goal's forecast.
import type { Checkpoint, Forecast, LastSession } from '../../forecast/index.ts';
import { startGoal, type SavedGoal } from './goals.ts';

/** A saved goal with its forecast, once its history has loaded. */
export interface GoalProgress {
  goal: SavedGoal;
  result: Forecast | null;
  error: string;
  loading: boolean;
}
export type LoadedGoal = GoalProgress & { result: Forecast };

export const isReached = ({ goal, result }: GoalProgress) => Boolean(goal.reachedOn ?? result?.reachedOn);
export const isLoaded = (p: GoalProgress): p is LoadedGoal => p.result !== null;

export const activeGoals = (all: GoalProgress[]) =>
  all.filter((p) => !isReached(p)).sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline));

export const reachedGoals = (all: GoalProgress[]) =>
  all.filter(isReached).sort((a, b) => reachedDate(b).localeCompare(reachedDate(a)));

export const reachedDate = ({ goal, result }: GoalProgress) => goal.reachedOn ?? result?.reachedOn ?? '';

/** How much of the way from the level a goal started at to its target `level` is, 0 to 1. */
export function shareOfGoal({ baseline, target }: Pick<SavedGoal, 'baseline' | 'target'>, level: number) {
  if (level >= target) return 1;
  if (baseline >= target) return 0; // started at the target or past it, then dropped
  return Math.max(0, (level - baseline) / (target - baseline));
}

/** The same for a goal now. An estimate isn't progress: nothing has been logged yet. */
export const progressShare = (goal: SavedGoal, r: Forecast) => (r.estimate ? 0 : shareOfGoal(goal, r.currentRaw));

/** Off pace, or out of time. A stretch goal is left alone for its first week: it was meant to be hard. */
export const needsDecision = ({ result: r }: LoadedGoal) =>
  r.verdict === 'unlikely' || r.verdict === 'stalled' || r.verdict === 'missed' ||
  (r.verdict === 'stretch' && (r.tracking?.weeksIn ?? 0) >= 1);

/** The most recent day with a goal's exercise in it, and how each one went. */
export function lastWorkout(all: LoadedGoal[]): { date: string; items: (LastSession & { goal: SavedGoal })[] } | null {
  const sessions = all.flatMap(({ goal, result }) => (result.lastSession ? [{ goal, ...result.lastSession }] : []));
  const date = sessions.map((s) => s.date).sort().at(-1);
  if (!date) return null;
  const seen = new Set<string>(); // a reached goal and the next one can share an exercise
  const items = sessions.filter((s) => {
    const key = `${s.goal.exerciseId}:${s.goal.metric}`;
    if (s.date !== date || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { date, items };
}

/** How many goals are on pace, and how many of this week's targets are done. */
export function weekSummary(goals: LoadedGoal[]) {
  const weeks = goals.flatMap((g) => g.result.thisWeek ?? []);
  return {
    onPace: goals.filter((g) => g.result.verdict === 'on-track').length,
    weeks: weeks.length,
    done: weeks.filter((w) => w.done).length,
  };
}

/** Up to three stops on the way, evenly spread, then the target itself. */
export function milestones(rows: Checkpoint[]) {
  const stops = Math.min(4, rows.length);
  return Array.from({ length: stops }, (_, i) => rows[Math.round(((i + 1) * rows.length) / stops) - 1]);
}

/** One suggested change: a target or a date that fits your pace. */
export interface ChangeGoal { item: LoadedGoal; to: { target: number } | { deadline: string } }

/** The goal with that change made, started again from today's level. */
export const changedGoal = ({ item: { goal, result }, to }: ChangeGoal): SavedGoal =>
  startGoal({ ...goal, ...to }, { title: goal.title, currentLevel: result.currentRaw, estimate: result.estimate, id: goal.id });
