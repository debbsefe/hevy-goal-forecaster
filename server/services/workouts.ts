// Each user's recent workouts, kept in memory and kept up to date with as few Hevy calls as possible.
//
// First visit: fetch the latest ~150 workouts (up to 15 pages of 10).
// After that:  ask Hevy only what changed since the last sync (/v1/workouts/events), at most once a minute.
// Both the exercise list and each exercise's history are read from this copy, so checking a goal
// costs no extra Hevy calls. Hevy allows 1,000 requests per 5 minutes per server, so this matters.
//
// Memory stays bounded: workouts are slimmed to what the forecast needs, each user keeps at most
// MAX_WORKOUTS, users idle for an hour are dropped, and there's a cap on users.
import type { ExerciseSummary, HistorySet } from '../../shared/api.ts';
import { ownerKey, type HevyApi } from '../integrations/hevy/api.ts';
import type { EventsPage, HevyWorkout, WorkoutsPage } from '../integrations/hevy/types.ts';
import type { Session } from './sessions.ts';

const FIRST_PAGES = 15;          // 10 workouts per page
const MAX_EVENT_PAGES = 15;      // more changes than this: start over with a full fetch
const MAX_WORKOUTS = 300;
const OVERLAP_MS = 60 * 1000;    // ask for a little before the last sync, in case our clock and Hevy's differ
const IDLE_MS = 60 * 60 * 1000;

interface UserWorkouts {
  byId: Map<string, HevyWorkout>;
  syncedAt: number; // when the last sync started
  checkedAt: number; // when it finished
  usedAt: number;
}

export function createWorkoutStore(hevy: HevyApi, { freshMs = 60_000, maxUsers = 1000 } = {}) {
  const users = new Map<string, UserWorkouts>(); // insertion order = least recently used first
  const syncing = new Map<string, Promise<void>>(); // one sync at a time per user

  setInterval(() => {
    const cutoff = Date.now() - IDLE_MS;
    for (const [k, u] of users) if (u.usedAt < cutoff) users.delete(k);
  }, 5 * 60 * 1000).unref();

  async function fullSync(key: string, session: Session | null) {
    const startedAt = Date.now();
    const byId = new Map<string, HevyWorkout>();
    for (let page = 1; page <= FIRST_PAGES; page++) {
      const data = await hevy.get<WorkoutsPage>(`/v1/workouts?page=${page}&pageSize=10`, session, { cache: false });
      for (const w of data?.workouts ?? []) byId.set(w.id, slim(w));
      if (!data || page >= (data.page_count || 0)) break;
    }
    while (users.size >= maxUsers) users.delete(users.keys().next().value!);
    users.set(key, { byId, syncedAt: startedAt, checkedAt: Date.now(), usedAt: Date.now() });
  }

  /** Applies what changed since the last sync. False if there was too much: do a full sync instead. */
  async function pullChanges(u: UserWorkouts, session: Session | null): Promise<boolean> {
    const startedAt = Date.now();
    const since = new Date(u.syncedAt - OVERLAP_MS).toISOString();
    const changes: EventsPage['events'] = [];
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({ page: String(page), pageSize: '10', since });
      const data = await hevy.get<EventsPage>(`/v1/workouts/events?${q}`, session, { cache: false });
      changes.push(...(data?.events ?? []));
      if (!data || page >= (data.page_count || 0)) break;
      if (page >= MAX_EVENT_PAGES) return false;
    }
    // Only apply once every page arrived, so a failed sync never leaves a half-updated copy.
    for (const e of changes) {
      if (e.type === 'deleted') u.byId.delete(e.id);
      else if (e.type === 'updated') u.byId.set(e.workout.id, slim(e.workout));
    }
    trim(u);
    u.syncedAt = startedAt;
    u.checkedAt = Date.now();
    return true;
  }

  async function workouts(session: Session | null): Promise<HevyWorkout[]> {
    const key = ownerKey(session);
    const known = users.get(key);
    if (!known || Date.now() - known.checkedAt >= freshMs) {
      let running = syncing.get(key);
      if (!running) {
        running = (async () => {
          if (!known || !(await pullChanges(known, session))) await fullSync(key, session);
        })().finally(() => syncing.delete(key));
        syncing.set(key, running);
      }
      await running;
    }
    const u = users.get(key)!;
    u.usedAt = Date.now();
    users.delete(key); // move to the back: most recently used
    users.set(key, u);
    return [...u.byId.values()];
  }

  /** Exercises the user has actually done, most frequent first. */
  async function exercises(session: Session | null): Promise<ExerciseSummary[]> {
    const byId = new Map<string, ExerciseSummary>();
    for (const w of await workouts(session)) {
      for (const ex of w.exercises ?? []) {
        const id = ex.exercise_template_id;
        if (!id) continue;
        const e = byId.get(id) ?? { id, title: ex.title, sessions: 0, lastDone: null, hasWeight: false };
        e.sessions++;
        if (!e.lastDone || w.start_time > e.lastDone) e.lastDone = w.start_time;
        if ((ex.sets ?? []).some((s) => (s.weight_kg ?? 0) > 0)) e.hasWeight = true;
        byId.set(id, e);
      }
    }
    return [...byId.values()].sort((a, b) => b.sessions - a.sessions);
  }

  /** Every logged set of one exercise in the stored workouts. */
  async function history(session: Session | null, exerciseId: string): Promise<HistorySet[]> {
    return (await workouts(session)).flatMap((w) =>
      (w.exercises ?? [])
        .filter((ex) => ex.exercise_template_id === exerciseId)
        .flatMap((ex) => (ex.sets ?? []).map((s) => ({
          date: w.start_time,
          reps: s.reps,
          weight_kg: s.weight_kg,
          set_type: s.type ?? 'normal',
        }))),
    );
  }

  return { exercises, history };
}

/** Keep only what the forecast uses (no notes, media, etc.). */
function slim(w: HevyWorkout): HevyWorkout {
  return {
    id: w.id,
    start_time: w.start_time,
    exercises: (w.exercises ?? []).map((ex) => ({
      exercise_template_id: ex.exercise_template_id,
      title: ex.title,
      sets: (ex.sets ?? []).map((s) => ({ type: s.type, reps: s.reps ?? null, weight_kg: s.weight_kg ?? null })),
    })),
  };
}

/** Drop the oldest workouts beyond MAX_WORKOUTS. */
function trim(u: UserWorkouts) {
  if (u.byId.size <= MAX_WORKOUTS) return;
  const newestFirst = [...u.byId.values()].sort((a, b) => b.start_time.localeCompare(a.start_time));
  u.byId = new Map(newestFirst.slice(0, MAX_WORKOUTS).map((w) => [w.id, w]));
}
