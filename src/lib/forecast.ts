// Forecast logic. Pure functions, used by the page and by the tests.
//
// Method, kept simple and explainable:
// 1. One number per session: most reps in a working set, or the best estimated 1-rep max (Epley).
// 2. Best per week; a straight trend line through the last 8 weeks gives a rate per week.
// 3. Progress slows over time, so gains are projected with a saturating curve:
//      gain(W) = rate * W / (1 + W / 52)   (W in weeks; ~2/3 of linear after 6 months, 1/2 after a year)
// 4. Verdict compares the projection on the deadline with the target.
//
// Returns numbers and codes only. The words are in copy.ts, so they can change (or be translated)
// without touching the maths.

import type { HistorySet, Metric } from '../../shared/api.ts';
export type { Metric };
export type Confidence = 'good' | 'fair' | 'low';
export type Verdict = 'on-track' | 'stretch' | 'unlikely' | 'stalled' | 'achieved' | 'missed';

export interface GoalInput {
  metric: Metric;
  target: number;
  deadline: string; // YYYY-MM-DD
  createdAt?: number;
  baseline?: number;
}

/** Things worth telling the user about the forecast. */
export type Note =
  | { kind: 'little-data'; weeks: number; trendWeeks: number }
  | { kind: 'long-break'; days: number }
  | { kind: 'flat'; trendWeeks: number };

/** How to train for a checkpoint. */
export type Plan =
  | { metric: 'reps'; top: number; backOff: number }
  | { metric: 'e1rm'; kgFor5: number; kgFor3: number };

export interface Checkpoint { week: number; date: string; value: number; plan: Plan }
export interface Tracking { expected: number; status: 'ahead' | 'on-path' | 'behind'; weeksIn: number }
export interface Point { t: number; value: number }
export interface WeekPoint { x: number; value: number }

export type ForecastError = 'no-history' | 'no-weighted-sets' | 'no-sets';

export interface Forecast {
  metric: Metric;
  target: number;
  current: number;
  currentRaw: number;
  rate: number;
  confidence: Confidence;
  weeksLeft: number;
  neededPerWeek: number;
  projected: number;
  verdict: Verdict;
  etaDate: string | null;
  sessions: Point[];
  weekly: WeekPoint[];
  fit: { slope: number; intercept: number } | null;
  daysSinceLast: number;
  notes: Note[];
  checkpoints: Checkpoint[];
  tracking: Tracking | null;
}

export const DAY = 864e5;
export const WEEK = 7 * DAY;
const TREND_WEEKS = 8;
const SLOWDOWN_WEEKS = 52;

export const METRICS: Record<Metric, { unit: string; round: (v: number) => number }> = {
  reps: { unit: 'reps', round: (v) => Math.round(v) },
  e1rm: { unit: 'kg', round: (v) => Math.round(v * 2) / 2 },
};

export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

/** YYYY-MM-DD of a moment in the user's own time zone (toISOString would give the UTC date). */
export function localDate(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A deadline is a whole day: the goal counts until the end of that day, local time. */
export function deadlineEnd(deadline: string) {
  const [y, m, d] = deadline.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

/** Collapse raw sets into one value per session, oldest first. */
export function sessionValues(sets: HistorySet[], metric: Metric): Point[] {
  const byDay = new Map<string, number>();
  for (const s of sets) {
    if (s.set_type === 'warmup' || !s.reps) continue;
    let v: number;
    if (metric === 'reps') v = s.reps;
    else {
      if (!s.weight_kg || s.reps > 12) continue; // e1RM is unreliable past ~12 reps
      v = e1rm(s.weight_kg, s.reps);
    }
    const day = s.date.slice(0, 10);
    byDay.set(day, Math.max(byDay.get(day) ?? -Infinity, v));
  }
  return [...byDay.entries()]
    .map(([day, value]) => ({ t: Date.parse(day + 'T12:00:00Z'), value }))
    .sort((a, b) => a.t - b.t);
}

/** Best value per calendar week counted back from `now`. x = weeks relative to now (negative = past). */
export function weeklyBests(sessions: Point[], now: number): WeekPoint[] {
  const weeks = new Map<number, number>();
  for (const s of sessions) {
    const k = Math.floor((now - s.t) / WEEK);
    if (k < 0) continue;
    weeks.set(k, Math.max(weeks.get(k) ?? -Infinity, s.value));
  }
  return [...weeks.entries()].map(([k, value]) => ({ x: -k, value })).sort((a, b) => a.x - b.x);
}

function linearFit(points: WeekPoint[]) {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.value, 0) / n;
  let sxy = 0, sxx = 0;
  for (const p of points) { sxy += (p.x - mx) * (p.value - my); sxx += (p.x - mx) ** 2; }
  const slope = sxx ? sxy / sxx : 0;
  return { slope, intercept: my - slope * mx };
}

export const gainCurve = (weeks: number) => (weeks <= 0 ? 0 : weeks / (1 + weeks / SLOWDOWN_WEEKS));

/** Typical rates when there's too little data: deliberately modest. */
function typicalRate(metric: Metric, current: number) {
  if (metric === 'reps') return Math.min(2, Math.max(0.5, current * 0.05));
  return current * 0.0075; // ~0.75% of 1RM per week
}

export function forecast(sets: HistorySet[], goal: GoalInput, now = Date.now()): Forecast | { error: ForecastError } {
  const { metric, target } = goal;
  const round = METRICS[metric].round;
  if (!sets.length) return { error: 'no-history' };
  const sessions = sessionValues(sets, metric);
  if (!sessions.length) {
    const hasWorkingSets = sets.some((s) => s.set_type !== 'warmup' && s.reps);
    return { error: metric === 'e1rm' && hasWorkingSets ? 'no-weighted-sets' : 'no-sets' };
  }

  const last = sessions[sessions.length - 1];
  const daysSinceLast = Math.floor((now - last.t) / DAY);
  // Current level: best session in the 14 days up to the latest session.
  const current = Math.max(...sessions.filter((s) => s.t >= last.t - 14 * DAY).map((s) => s.value));

  const weekly = weeklyBests(sessions, now);
  const recent = weekly.filter((p) => p.x > -TREND_WEEKS);
  let rate: number, confidence: Confidence, fit: Forecast['fit'] = null;
  if (recent.length >= 3) {
    fit = linearFit(recent);
    rate = fit.slope;
    confidence = recent.length >= 6 ? 'good' : 'fair';
  } else {
    rate = typicalRate(metric, current);
    confidence = 'low';
  }

  const weeksLeft = Math.max(0, (deadlineEnd(goal.deadline) - now) / WEEK);
  const projected = current + Math.max(0, rate) * gainCurve(weeksLeft);
  const neededPerWeek = weeksLeft > 0 ? (target - current) / weeksLeft : Infinity;

  let verdict: Verdict;
  if (current >= target) verdict = 'achieved';
  else if (weeksLeft <= 0) verdict = 'missed';
  else if (rate <= 0) verdict = 'stalled';
  else if (projected >= target) verdict = 'on-track';
  else if (projected - current >= 0.7 * (target - current)) verdict = 'stretch';
  else verdict = 'unlikely';

  // When would you get there at this rate? (search up to 2 years)
  let etaWeeks: number | null = null;
  if (rate > 0 && current < target) {
    for (let w = 0.5; w <= 104; w += 0.5) {
      if (current + rate * gainCurve(w) >= target) { etaWeeks = w; break; }
    }
  }

  const notes: Note[] = [];
  if (confidence === 'low') notes.push({ kind: 'little-data', weeks: recent.length, trendWeeks: TREND_WEEKS });
  if (daysSinceLast > 21) notes.push({ kind: 'long-break', days: daysSinceLast });
  if (rate <= 0 && confidence !== 'low') notes.push({ kind: 'flat', trendWeeks: TREND_WEEKS });

  return {
    metric, target, current: round(current), currentRaw: current,
    rate, confidence, weeksLeft, neededPerWeek,
    projected: round(projected), verdict,
    etaDate: etaWeeks != null ? localDate(now + etaWeeks * WEEK) : null,
    sessions, weekly, fit, daysSinceLast, notes,
    checkpoints: checkpoints(current, goal, now),
    tracking: tracking(current, goal, now),
  };
}

/** Weekly targets from now to the deadline, following the same slowing curve. */
export function checkpoints(current: number, goal: GoalInput, now: number): Checkpoint[] {
  const { metric, target } = goal;
  const round = METRICS[metric].round;
  const total = (deadlineEnd(goal.deadline) - now) / WEEK;
  if (total <= 0 || current >= target) return [];
  const n = Math.max(1, Math.ceil(total));
  const step = n > 26 ? Math.ceil(n / 26) : 1; // keep the table readable
  const rows: Checkpoint[] = [];
  for (let w = step; w <= n; w += step) {
    const x = Math.min(w, total);
    const value = current + (target - current) * (gainCurve(x) / gainCurve(total));
    rows.push({ week: w, date: localDate(now + x * WEEK), value: round(value), plan: plan(metric, value) });
  }
  if (rows.at(-1)?.value !== round(target)) rows.push({ week: n, date: goal.deadline.slice(0, 10), value: round(target), plan: plan(metric, target) });
  return rows;
}

/** Reps: one max set, then back-off sets at ~65%. Strength: the weight that gives this 1RM at 5 or 3 reps. */
export function plan(metric: Metric, value: number): Plan {
  if (metric === 'reps') {
    const top = Math.round(value);
    return { metric, top, backOff: Math.max(1, Math.round(top * 0.65)) };
  }
  const kgFor = (reps: number) => Math.round(value / (1 + reps / 30) / 2.5) * 2.5;
  return { metric, kgFor5: kgFor(5), kgFor3: kgFor(3) };
}

/** Since the goal was set: ahead of, on, or behind the planned path? */
export function tracking(current: number, goal: GoalInput, now: number): Tracking | null {
  if (!goal.createdAt || goal.baseline == null) return null;
  const total = (deadlineEnd(goal.deadline) - goal.createdAt) / WEEK;
  const elapsed = (now - goal.createdAt) / WEEK;
  if (total <= 0 || elapsed < 0.5) return null;
  const expected = goal.baseline + (goal.target - goal.baseline) * (gainCurve(Math.min(elapsed, total)) / gainCurve(total));
  const tol = goal.metric === 'reps' ? 1 : expected * 0.015;
  const status = current >= expected + tol ? 'ahead' : current <= expected - tol ? 'behind' : 'on-path';
  return { expected: METRICS[goal.metric].round(expected), status, weeksIn: Math.floor(elapsed) };
}
