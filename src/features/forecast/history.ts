// Raw sets -> one best value per session -> one best value per week.
import type { HistorySet } from '../../../shared/api.ts';
import { DAY, localDate, WEEK } from './dates.ts';
import { METRICS } from './metrics.ts';
import type { Metric, Point, WeekPoint } from './types.ts';

/** One value per session (the best working set), oldest first. Warm-ups don't count. */
export function sessionValues(sets: HistorySet[], metric: Metric): Point[] {
  const byDay = new Map<string, number>();
  for (const s of sets) {
    if (s.set_type === 'warmup' || !s.reps) continue;
    const v = METRICS[metric].valueOf({ reps: s.reps, weight_kg: s.weight_kg });
    if (v == null) continue;
    const day = localDate(Date.parse(s.date)); // the user's own day, as weeks and deadlines are
    byDay.set(day, Math.max(byDay.get(day) ?? -Infinity, v));
  }
  return [...byDay.entries()]
    .map(([day, value]) => ({ t: Date.parse(day + 'T12:00:00'), value }))
    .sort((a, b) => a.t - b.t);
}

/** Best value per calendar week counted back from `now`. x = weeks relative to now (negative = past). */
export function weeklyBests(sessions: Point[], now: number): WeekPoint[] {
  const weeks = new Map<number, number>();
  for (const s of sessions) {
    const k = Math.max(0, Math.floor((now - s.t) / WEEK)); // sessions sit at noon, so today's can be "later"
    weeks.set(k, Math.max(weeks.get(k) ?? -Infinity, s.value));
  }
  return [...weeks.entries()].map(([k, value]) => ({ x: -k, value })).sort((a, b) => a.x - b.x);
}

/** Current level: the best session in the 14 days up to the latest one. */
export function currentLevel(sessions: Point[]) {
  const last = sessions[sessions.length - 1];
  return Math.max(...sessions.filter((s) => s.t >= last.t - 14 * DAY).map((s) => s.value));
}
