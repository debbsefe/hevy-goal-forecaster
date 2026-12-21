// Each user's recent workouts, kept in memory and kept up to date with as few calls as possible.
//
// First visit: fetch the latest ~150 workouts (up to 15 pages of 10).
// After that:  ask only for what changed since the last sync, at most once a minute.
// Each exercise's history (and what's been done, for the exercise list) is read from this copy, so
// checking a goal costs no extra calls. Hevy allows 1,000 requests per 5 minutes per server.
import type { HistorySet } from '../../shared/api.ts';
import type { Workout, WorkoutChange, WorkoutProvider } from './provider.ts';
import { ownerKey, type Session } from './sessions.ts';
import { createUserCache } from './userCache.ts';

const FIRST_PAGES = 15;
const MAX_CHANGE_PAGES = 15;     // more changes than this: start over with a full fetch
const MAX_WORKOUTS = 300;
const OVERLAP_MS = 60 * 1000;    // ask for a little before the last sync, in case our clock and the app's differ

interface UserWorkouts {
  byId: Map<string, Workout>;
  syncedAt: number; // when the last sync started
}

export type WorkoutStore = ReturnType<typeof createWorkoutStore>;

export function createWorkoutStore(provider: WorkoutProvider, { freshMs = 60_000, maxUsers = 1000 } = {}) {
  const cache = createUserCache<UserWorkouts>({ maxUsers });

  async function fullSync(session: Session | null): Promise<UserWorkouts> {
    const syncedAt = Date.now();
    const byId = new Map<string, Workout>();
    for (let page = 1; page <= FIRST_PAGES; page++) {
      const { items, pageCount } = await provider.workouts(session, page);
      for (const w of items) byId.set(w.id, w);
      if (page >= pageCount) break;
    }
    return { byId, syncedAt };
  }

  /** The previous copy plus what changed since. Null if too much changed: do a full sync instead. */
  async function pullChanges(previous: UserWorkouts, session: Session | null): Promise<UserWorkouts | null> {
    const syncedAt = Date.now();
    const since = new Date(previous.syncedAt - OVERLAP_MS);
    const changes: WorkoutChange[] = [];
    for (let page = 1; ; page++) {
      const { items, pageCount } = await provider.workoutChanges(session, since, page);
      changes.push(...items);
      if (page >= pageCount) break;
      if (page >= MAX_CHANGE_PAGES) return null;
    }
    // Applied to a copy once every page arrived, so a failed sync never leaves a half-updated one.
    const byId = new Map(previous.byId);
    for (const c of changes) {
      if (c.kind === 'deleted') byId.delete(c.id);
      else byId.set(c.workout.id, c.workout);
    }
    return { byId: keepNewest(byId, MAX_WORKOUTS), syncedAt };
  }

  /** The user's stored workouts, synced first if the copy is more than `freshMs` old. */
  async function recent(session: Session | null): Promise<Workout[]> {
    const u = await cache.get(ownerKey(session), freshMs, async (previous) =>
      (previous && (await pullChanges(previous, session))) || fullSync(session));
    return [...u.byId.values()];
  }

  /** Every logged set of one exercise in the stored workouts. */
  async function history(session: Session | null, exerciseId: string): Promise<HistorySet[]> {
    return (await recent(session)).flatMap((w) =>
      w.exercises
        .filter((ex) => ex.templateId === exerciseId)
        .flatMap((ex) => ex.sets.map((s) => ({ date: w.startTime, reps: s.reps, weight_kg: s.weightKg, set_type: s.type }))),
    );
  }

  return { recent, history };
}

function keepNewest(byId: Map<string, Workout>, max: number) {
  if (byId.size <= max) return byId;
  const newestFirst = [...byId.values()].sort((a, b) => b.startTime.localeCompare(a.startTime));
  return new Map(newestFirst.slice(0, max).map((w) => [w.id, w]));
}
