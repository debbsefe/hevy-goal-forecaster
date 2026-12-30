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

/** The same goal, not started again since. */
export const sameTracking = (a: SavedGoal, b: SavedGoal) => a.id === b.id && a.createdAt === b.createdAt && sameGoal(a, b);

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

/** Adds goals, or updates them by id, taking out `replacing` if given. */
export function putGoals(all: SavedGoal[], added: SavedGoal[], replacing?: string): SavedGoal[] {
  const byId = new Map(added.map((g) => [g.id, g])); // the last one wins if an id comes twice
  return [...all.filter((g) => !byId.has(g.id) && g.id !== replacing), ...byId.values()];
}

/** Puts goals back after an undo, taking out the one that was `added` instead. Null if a newer active goal is in the way. */
export function restoreGoals(all: SavedGoal[], back: SavedGoal[], added?: string): SavedGoal[] | null {
  const others = all.filter((g) => g.id !== added && !back.some((b) => b.id === g.id));
  if (back.some((g) => !g.reachedOn && activeGoalFor(others, g))) return null;
  return putGoals(others, back);
}

/** Adds goals from a file. An active goal already here wins over another one for the same exercise and measure. */
export function mergeImported(all: SavedGoal[], imported: SavedGoal[]): { goals: SavedGoal[]; count: number } {
  let goals = all, count = 0;
  for (let g of putGoals([], imported)) {
    const mine = goals.find((s) => s.id === g.id);
    if (mine?.reachedOn && sameTracking(mine, g)) g = { ...g, reachedOn: mine.reachedOn }; // the file may be older
    if (!g.reachedOn && (activeGoalFor(goals, g)?.id ?? g.id) !== g.id) continue;
    goals = putGoals(goals, [g]);
    count++;
  }
  return { goals, count };
}

/** A real day written as YYYY-MM-DD (2027-02-30 isn't one). */
const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && localDate(Date.parse(`${v}T12:00:00`)) === v;

/** Saved goals from storage or an imported file. Anything that isn't a complete goal is left out. */
export function readSavedGoals(data: unknown): SavedGoal[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((g): SavedGoal[] => {
    if (!g || typeof g !== 'object') return [];
    const { id, exerciseId, metric, target, deadline, title, createdAt, baseline, reachedOn, cover } = g as Record<string, unknown>;
    if (typeof exerciseId !== 'string' || typeof title !== 'string' || (metric !== 'reps' && metric !== 'e1rm')) return [];
    if (typeof target !== 'number' || !Number.isFinite(target) || target <= 0 || !isDay(deadline)) return [];
    if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || typeof baseline !== 'number' || !Number.isFinite(baseline)) return [];
    return [{
      id: typeof id === 'string' && id ? id : `${exerciseId}:${metric}:${createdAt}`, // goals saved before ids existed
      exerciseId, metric, target, deadline, title, createdAt, baseline,
      ...(isDay(reachedOn) ? { reachedOn } : {}),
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
