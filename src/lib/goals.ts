// Goals: what they hold, and what makes two of them "the same". One rule, used everywhere.
//
// - goalKey: exercise + measure. There is one active goal per key; a new one replaces it.
//   Reached goals stay as a record.
// - sameGoal: key + target + deadline. Saving the same goal again changes nothing.
import { isCover } from './covers.ts';
import { localDate, WEEK, type Metric } from './forecast/index.ts';

export interface Goal {
  exerciseId: string;
  metric: Metric;
  target: number;
  deadline: string; // YYYY-MM-DD
}

/** A goal saved in this browser: remembers when tracking started and from what level. */
export interface SavedGoal extends Goal {
  id: string;
  title: string;
  createdAt: number;
  baseline: number;
  /** YYYY-MM-DD, once the target has been hit. */
  reachedOn?: string;
  /** The picture chosen for it (see covers.ts); without one it gets a picture that suits the exercise. */
  cover?: string;
}

/** What the form edits: target is still text while typing. */
export interface Draft extends Omit<Goal, 'target'> {
  target: string;
}

export const goalKey = (g: Pick<Goal, 'exerciseId' | 'metric'>) => `${g.exerciseId}:${g.metric}`;

export const sameGoal = (a: Goal, b: Goal) => goalKey(a) === goalKey(b) && a.target === b.target && a.deadline === b.deadline;

/** The active goal this one would take the place of. */
export const activeGoalFor = (goals: SavedGoal[], g: Pick<Goal, 'exerciseId' | 'metric'>) =>
  goals.find((s) => !s.reachedOn && goalKey(s) === goalKey(g)) ?? null;

/** Starts tracking from today's level. Changing a goal starts it again, keeping its id. */
export const startGoal = (
  { exerciseId, metric, target, deadline }: Goal,
  { title, currentLevel, id, now = Date.now() }: { title: string; currentLevel: number; id?: string; now?: number },
): SavedGoal => ({
  id: id ?? `${exerciseId}:${metric}:${now}`,
  exerciseId, metric, target, deadline, title,
  createdAt: now,
  baseline: currentLevel,
});

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Saved goals from storage or an imported file. Anything that isn't a complete goal is left out. */
export function readSavedGoals(data: unknown): SavedGoal[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((g): SavedGoal[] => {
    if (!g || typeof g !== 'object') return [];
    const { id, exerciseId, metric, target, deadline, title, createdAt, baseline, reachedOn, cover } = g as Record<string, unknown>;
    if (typeof exerciseId !== 'string' || typeof title !== 'string' || (metric !== 'reps' && metric !== 'e1rm')) return [];
    if (typeof target !== 'number' || !(target > 0) || typeof deadline !== 'string' || !DATE.test(deadline)) return [];
    if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || typeof baseline !== 'number' || !Number.isFinite(baseline)) return [];
    return [{
      id: typeof id === 'string' && id ? id : `${exerciseId}:${metric}:${createdAt}`, // goals saved before ids existed
      exerciseId, metric, target, deadline, title, createdAt, baseline,
      ...(typeof reachedOn === 'string' && DATE.test(reachedOn) ? { reachedOn } : {}),
      ...(isCover(cover) ? { cover } : {}),
    }];
  });
}

export const toDraft = (g: Goal): Draft => ({ exerciseId: g.exerciseId, metric: g.metric, target: String(g.target), deadline: g.deadline });

/** The goal being typed, or null while it's incomplete. */
export function fromDraft(d: Draft, now = Date.now()): Goal | null {
  const target = Number(d.target);
  if (!d.exerciseId || !(target > 0) || !d.deadline || d.deadline < localDate(now)) return null;
  return { ...d, target };
}

const DEFAULT_WEEKS = 12;
export const defaultDeadline = (now = Date.now()) => localDate(now + DEFAULT_WEEKS * WEEK);

export const emptyDraft = (): Draft => ({ exerciseId: '', metric: 'reps', target: '', deadline: defaultDeadline() });
