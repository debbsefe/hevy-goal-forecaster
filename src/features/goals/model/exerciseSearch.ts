import type { ExerciseSummary } from '../../../../shared/api.ts';

export interface ExerciseGroups {
  recent: ExerciseSummary[];
  rest: ExerciseSummary[];
}

// Letters and digits in any script, so custom exercises named in any language can be found.
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Filters by query (every word must start a word of the title, muscle or equipment, so "bench db"
 * finds "Bench Press (Dumbbell)") and splits into done recently / everything else.
 * Keeps the server's order: most recent first, then A–Z.
 */
export function searchExercises(list: ExerciseSummary[], query: string): ExerciseGroups {
  const q = words(query);
  const aliases: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell' };
  const terms = q.map((w) => aliases[w] ?? w);
  const matches = (e: ExerciseSummary) => {
    if (!terms.length) return true;
    const hay = words([e.title, e.primaryMuscle ?? '', e.equipment ?? ''].join(' '));
    return terms.every((t) => hay.some((h) => h.startsWith(t)));
  };
  const found = list.filter(matches);
  return { recent: found.filter((e) => e.lastDone), rest: found.filter((e) => !e.lastDone) };
}
