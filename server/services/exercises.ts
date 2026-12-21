// Every exercise a user can set a goal for: Hevy's library plus their custom exercises, merged with
// what they've done (from the workout store).
//
// The library rarely changes, so each user's copy is kept for hours: a few Hevy calls (100 per page)
// per user per TTL. Time and distance exercises are left out because the forecast can't measure them.
import type { ExerciseSummary, Metric } from '../../shared/api.ts';
import { AppError } from '../errors.ts';
import { ownerKey, type HevyApi } from '../integrations/hevy/api.ts';
import type { HevyExerciseTemplate, HevyWorkout, TemplatesPage } from '../integrations/hevy/types.ts';
import type { Session } from './sessions.ts';

const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_PAGES = 30; // 100 per page; Hevy's library is a few hundred

/** Exercise types the forecast supports, and the measure each suggests. */
const METRIC_FOR_TYPE: Record<string, Metric> = {
  weight_reps: 'e1rm',
  reps_only: 'reps',
  bodyweight_reps: 'reps',
  bodyweight_assisted_reps: 'reps',
};

export function createExerciseLibrary(
  hevy: HevyApi,
  workouts: { recent: (s: Session | null) => Promise<HevyWorkout[]> },
  { ttlMs = TTL_MS, maxUsers = 1000 } = {},
) {
  const cache = new Map<string, { at: number; templates: HevyExerciseTemplate[] }>(); // oldest first
  const loading = new Map<string, Promise<HevyExerciseTemplate[]>>();

  async function fetchAll(session: Session | null) {
    const all: HevyExerciseTemplate[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await hevy.get<TemplatesPage>(`/v1/exercise_templates?page=${page}&pageSize=100`, session, { cache: false });
      // A missing page would leave a partial library cached for hours: fail instead, and retry next time.
      if (!data) throw new AppError('provider_error', { detail: `exercise templates page ${page} not found` });
      all.push(...(data.exercise_templates ?? []));
      if (page >= (data.page_count || 0)) break;
    }
    return all;
  }

  async function templates(session: Session | null) {
    const key = ownerKey(session);
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.templates;
    let running = loading.get(key);
    if (!running) {
      running = fetchAll(session)
        .then((t) => {
          cache.delete(key);
          while (cache.size >= maxUsers) cache.delete(cache.keys().next().value!);
          cache.set(key, { at: Date.now(), templates: t });
          return t;
        })
        .finally(() => loading.delete(key));
      loading.set(key, running);
    }
    return running;
  }

  /**
   * The library, or none if Hevy won't let this login read it or a page is missing: the picker then
   * lists only what's been done. Nothing is cached, so the next request tries again.
   */
  async function templatesOrNone(session: Session | null) {
    try {
      return await templates(session);
    } catch (e) {
      if (!(e instanceof AppError && (e.code === 'not_permitted' || e.code === 'provider_error'))) throw e;
      console.warn(`[${e.code}] ${e.detail}: listing exercises from history only`);
      return [];
    }
  }

  async function exercises(session: Session | null): Promise<ExerciseSummary[]> {
    const [t, w] = await Promise.all([templatesOrNone(session), workouts.recent(session)]);
    return mergeExercises(t, w);
  }

  return { exercises };
}

/**
 * Library + history -> the picker's list: supported types only, plus anything in the history that
 * the library doesn't have (e.g. a deleted custom exercise). Done most recently first, then A–Z.
 */
export function mergeExercises(templates: HevyExerciseTemplate[], workouts: HevyWorkout[]): ExerciseSummary[] {
  const done = new Map<string, { title: string; lastDone: string; hasWeight: boolean }>();
  for (const w of workouts) {
    for (const ex of w.exercises ?? []) {
      const id = ex.exercise_template_id;
      if (!id) continue;
      const d = done.get(id) ?? { title: ex.title, lastDone: w.start_time, hasWeight: false };
      if (w.start_time > d.lastDone) d.lastDone = w.start_time;
      if ((ex.sets ?? []).some((s) => (s.weight_kg ?? 0) > 0)) d.hasWeight = true;
      done.set(id, d);
    }
  }

  const list: ExerciseSummary[] = [];
  const seen = new Set<string>();
  for (const t of templates) {
    seen.add(t.id);
    const metric = METRIC_FOR_TYPE[t.type];
    if (!metric) continue; // time or distance: can't forecast
    list.push({
      id: t.id,
      title: t.title,
      metric,
      primaryMuscle: t.primary_muscle_group ?? null,
      secondaryMuscles: t.secondary_muscle_groups ?? [],
      equipment: t.equipment ?? null,
      custom: Boolean(t.is_custom),
      lastDone: done.get(t.id)?.lastDone ?? null,
    });
  }
  for (const [id, d] of done) {
    if (seen.has(id)) continue;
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
