// Which exercises are alike when the relatedness table doesn't say, e.g. custom ones: those that
// train the same muscle. That's enough to borrow a pace, but not to convert a level.
import type { ExerciseSummary, Metric } from '../../../../shared/api.ts';

/** "Muscle groups" that say nothing about what's trained. */
const VAGUE = new Set(['full_body', 'cardio', 'other']);
/** How many to compare: the closest few, so no long list of histories is loaded. */
const MAX_ALIKE = 5;

type Muscles = Pick<ExerciseSummary, 'primaryMuscle' | 'secondaryMuscles'>;

/** 0 unless the main muscle is the same; then 0.5 to 1, the more helping muscles they share. */
export function muscleMatch(a: Muscles, b: Muscles): number {
  if (!a.primaryMuscle || a.primaryMuscle !== b.primaryMuscle || VAGUE.has(a.primaryMuscle)) return 0;
  const all = new Set([...a.secondaryMuscles, ...b.secondaryMuscles]);
  const shared = a.secondaryMuscles.filter((m) => b.secondaryMuscles.includes(m)).length;
  return 0.5 + 0.5 * (all.size ? shared / all.size : 1);
}

/** Logged exercises for the same muscle in the same measure: the most alike first, then the most recent. */
export function alikeByMuscle(exercise: ExerciseSummary, metric: Metric, all: ExerciseSummary[]): ExerciseSummary[] {
  return all
    .flatMap((e) => (e.id !== exercise.id && e.lastDone && e.metric === metric ? [{ e, match: muscleMatch(exercise, e) }] : []))
    .filter(({ match }) => match > 0)
    .sort((a, b) => b.match - a.match || b.e.lastDone!.localeCompare(a.e.lastDone!))
    .slice(0, MAX_ALIKE)
    .map(({ e }) => e);
}
