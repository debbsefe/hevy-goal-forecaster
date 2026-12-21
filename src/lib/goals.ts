// What makes two goals "the same". One rule, used everywhere.
//
// - goalKey: one saved goal per exercise + measure. Saving a new target for the same
//   exercise and measure replaces the old one.
// - sameGoal: the exact goal (key + target + deadline). Only an exact match counts as
//   "saved", and only then do we know when tracking started and from what level.
import type { Metric } from './forecast/index.ts';

export interface Goal {
  exerciseId: string;
  metric: Metric;
  target: number;
  deadline: string; // YYYY-MM-DD
}

/** A goal saved in this browser: remembers when tracking started and from what level. */
export interface SavedGoal extends Goal {
  title: string;
  createdAt: number;
  baseline: number;
}

/** What the form edits: target is still text while typing. */
export interface Draft extends Omit<Goal, 'target'> {
  target: string;
}

type Identity = Pick<Goal, 'exerciseId' | 'metric'> & { target: number | string; deadline: string };

export const goalKey = (g: Pick<Identity, 'exerciseId' | 'metric'> & Partial<Identity>) => `${g.exerciseId}:${g.metric}`;

export const sameGoal = (a: Identity, b: Identity) =>
  goalKey(a) === goalKey(b) && Number(a.target) === Number(b.target) && a.deadline === b.deadline;

/** The saved copy of this exact goal, if any. */
export const findSaved = (saved: SavedGoal[], goal: Identity) => saved.find((g) => sameGoal(g, goal)) ?? null;

export const toSaved = (
  goal: Goal & Partial<SavedGoal>,
  { title, currentLevel, now = Date.now() }: { title: string; currentLevel: number; now?: number },
): SavedGoal => ({
  exerciseId: goal.exerciseId,
  metric: goal.metric,
  target: Number(goal.target),
  deadline: goal.deadline,
  title,
  createdAt: goal.createdAt ?? now,
  baseline: goal.baseline ?? currentLevel,
});

export const toDraft = (g: Goal): Draft => ({ exerciseId: g.exerciseId, metric: g.metric, target: String(g.target), deadline: g.deadline });

export const fromDraft = (d: Draft): Goal => ({ ...d, target: Number(d.target) });
