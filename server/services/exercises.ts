// Every exercise a user can set a goal for: the app's library plus their custom exercises, merged
// with what they've done (from the workout store).
//
// The library rarely changes, so each user's copy is kept for hours. Time and distance exercises
// are left out because the forecast can't measure them.
import type { ExerciseSummary, Metric } from '../../shared/api.ts';
import { AppError } from '../errors.ts';
import type { ExerciseTemplate, Workout, WorkoutProvider } from './provider.ts';
import { ownerKey, type Session } from './sessions.ts';
import { createUserCache } from './userCache.ts';
import type { WorkoutStore } from './workouts.ts';

const LIBRARY_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MAX_PAGES = 30; // 100 per page; Hevy's library is a few hundred

/** Exercise types the forecast supports, and the measure each suggests. */
const METRIC_FOR_TYPE: Record<string, Metric> = {
  weight_reps: 'e1rm',
  reps_only: 'reps',
  bodyweight_reps: 'reps',
  bodyweight_assisted_reps: 'reps',
};

export function createExerciseLibrary(
  provider: WorkoutProvider,
  workouts: Pick<WorkoutStore, 'recent'>,
  { maxAgeMs = LIBRARY_MAX_AGE_MS, maxUsers = 1000 } = {},
) {
  const cache = createUserCache<ExerciseTemplate[]>({ maxUsers, idleMs: maxAgeMs });

  async function fetchAll(session: Session | null) {
    const all: ExerciseTemplate[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { items, pageCount } = await provider.exerciseTemplates(session, page);
      all.push(...items);
      if (page >= pageCount) break;
    }
    return all;
  }

  /**
   * The library, or none if the app won't let this login read it or a page is missing: the picker
   * then lists only what's been done. A failed load isn't cached, so the next request tries again.
   */
  async function libraryOrNone(session: Session | null) {
    try {
      return await cache.get(ownerKey(session), maxAgeMs, () => fetchAll(session));
    } catch (e) {
      if (!(e instanceof AppError && (e.code === 'not_permitted' || e.code === 'provider_error'))) throw e;
      console.warn(`[${e.code}] ${e.detail}: listing exercises from history only`);
      return [];
    }
  }

  async function exercises(session: Session | null): Promise<ExerciseSummary[]> {
    const [library, done] = await Promise.all([libraryOrNone(session), workouts.recent(session)]);
    return mergeExercises(library, done);
  }

  return { exercises };
}

/**
 * Library + history -> the picker's list: supported types only, plus anything in the history that
 * the library doesn't have (e.g. a deleted custom exercise). Done most recently first, then A–Z.
 */
export function mergeExercises(library: ExerciseTemplate[], workouts: Workout[]): ExerciseSummary[] {
  const done = new Map<string, { title: string; lastDone: string; hasWeight: boolean }>();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      if (!ex.templateId) continue;
      const d = done.get(ex.templateId) ?? { title: ex.title, lastDone: w.startTime, hasWeight: false };
      if (w.startTime > d.lastDone) d.lastDone = w.startTime;
      if (ex.sets.some((s) => (s.weightKg ?? 0) > 0)) d.hasWeight = true;
      done.set(ex.templateId, d);
    }
  }

  const list: ExerciseSummary[] = [];
  const inLibrary = new Set<string>();
  for (const t of library) {
    inLibrary.add(t.id);
    const metric = METRIC_FOR_TYPE[t.type];
    if (!metric) continue; // time or distance: can't forecast
    list.push({
      id: t.id, title: t.title, metric,
      primaryMuscle: t.primaryMuscle, secondaryMuscles: t.secondaryMuscles, equipment: t.equipment, custom: t.custom,
      lastDone: done.get(t.id)?.lastDone ?? null,
    });
  }
  for (const [id, d] of done) {
    if (inLibrary.has(id)) continue;
    list.push({
      id, title: d.title, metric: d.hasWeight ? 'e1rm' : 'reps',
      primaryMuscle: null, secondaryMuscles: [], equipment: null, custom: false, lastDone: d.lastDone,
    });
  }

  return list.sort((a, b) => {
    if (a.lastDone && b.lastDone) return b.lastDone.localeCompare(a.lastDone) || a.title.localeCompare(b.title);
    if (a.lastDone) return -1;
    if (b.lastDone) return 1;
    return a.title.localeCompare(b.title);
  });
}
