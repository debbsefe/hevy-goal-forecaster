// The forecast for one goal. Method, kept simple and explainable:
// 1. One number per session, best per week (history.ts).
// 2. The level now, and a rate per week from a straight trend through the last 8 weeks (level.ts);
//    with under 3 weeks of data, a typical rate for the measure (metrics.ts), at low confidence.
//    With no history at all, level and rate come from a related exercise or the user's own number, if given (estimate.ts).
// 3. The rate is projected to the deadline with progress slowing over time (gainCurve).
// 4. The verdict compares that projection with the target.
import type { HistorySet } from '../../../shared/api.ts';
import { DAY, deadlineEnd, localDate, WEEK } from './dates.ts';
import { currentLevel, sessionValues } from './history.ts';
import { levelFrom, project, type Level } from './level.ts';
import { shownLevel } from './metrics.ts';
import { checkpoints, pathFor, tracking, weekTarget } from './plan.ts';
import { gainCurve, TREND_WEEKS } from './trend.ts';
import type { Forecast, ForecastError, GoalInput, LastSession, Metric, Note, Point, Verdict } from './types.ts';

/** Share of the gap the projection must cover for "stretch" rather than "unlikely". */
const STRETCH_SHARE = 0.7;
/** Days without training after which a level may no longer hold. */
export const LONG_BREAK_DAYS = 21;

export const daysSince = (day: string, now = Date.now()) => Math.floor((now - Date.parse(`${day}T12:00:00`)) / DAY);

const NOTHING_LOGGED = { sessions: [], weekly: [], fit: null, confidence: 'low', recentWeeks: 0 } satisfies Partial<Level>;

export function forecast(sets: HistorySet[], goal: GoalInput, now = Date.now()): Forecast | { error: ForecastError } {
  const { metric, target } = goal;
  const problem = historyProblem(sets, metric);
  const logged = levelFrom(sets, metric, now);
  const estimate = problem ? goal.estimate ?? null : null;
  if (problem && !estimate) return { error: problem };
  const { sessions, weekly, fit, confidence, recentWeeks } = logged ?? NOTHING_LOGGED;

  const last = sessions.at(-1);
  const daysSinceLast = last ? Math.floor((now - last.t) / DAY) : null;
  const current = logged ? logged.current : estimate!.level;
  const rate = logged ? logged.rate : estimate!.rate;

  const weeksLeft = Math.max(0, (deadlineEnd(goal.deadline) - now) / WEEK);
  const projected = project(current, rate, weeksLeft);
  const neededRate = weeksLeft > 0 ? Math.max(0, target - current) / gainCurve(weeksLeft) : Infinity;
  const eta = weeksToReach(current, target, rate);

  const reachedOn = goal.reachedOn ?? (estimate ? null : firstReached(sessions, current, goal)); // only a logged set counts
  const path = pathFor(current, goal, now);

  const notes: Note[] = [];
  if (estimate && problem) notes.push({ kind: 'estimated', from: estimate.from, ...(estimate.typed ? { typed: true } : {}), problem });
  else if (confidence === 'low') notes.push({ kind: 'little-data', weeks: recentWeeks, trendWeeks: TREND_WEEKS });
  const relatedDays = estimate?.lastDone ? daysSince(estimate.lastDone, now) : 0;
  if (estimate && relatedDays > LONG_BREAK_DAYS) notes.push({ kind: 'long-break', days: relatedDays, exercise: estimate.from });
  if (daysSinceLast !== null && daysSinceLast > LONG_BREAK_DAYS) notes.push({ kind: 'long-break', days: daysSinceLast });
  if (rate <= 0 && confidence !== 'low') notes.push({ kind: 'flat' });

  return {
    metric, target, current: shownLevel(current, metric), currentRaw: current,
    rate, confidence, weeksLeft, neededRate, reachedOn,
    projected: shownLevel(projected, metric), projectedRaw: projected,
    verdict: reachedOn ? 'achieved' : verdictFor({ current, target, projected, rate, weeksLeft, estimated: estimate !== null }),
    etaDate: eta != null ? localDate(now + eta * WEEK) : null,
    sessions, weekly, fit, daysSinceLast, notes,
    checkpoints: reachedOn ? [] : checkpoints(path, metric, now),
    thisWeek: reachedOn ? null : weekTarget(path, metric, sessions, now),
    tracking: tracking(current, goal, now),
    lastSession: last ? compareLast(sessions) : null,
    estimate, problem,
    recentSessions: sessions.filter((s) => s.t > now - 4 * WEEK).length,
  };
}

/** Why this history can't be forecast, whatever the target; null if it can. */
export function historyProblem(sets: HistorySet[], metric: Metric): ForecastError | null {
  if (!sets.length) return 'no-history';
  if (sessionValues(sets, metric).length) return null;
  const hasWorkingSets = sets.some((s) => s.set_type !== 'warmup' && s.reps);
  return metric === 'e1rm' && hasWorkingSets ? 'no-weighted-sets' : 'no-sets';
}

/** For a saved goal: the day the target was first hit since it was set. */
function firstReached(sessions: Point[], current: number, goal: GoalInput): string | null {
  if (!goal.createdAt) return null;
  const since = localDate(goal.createdAt);
  const hit = sessions.find((s) => localDate(s.t) >= since && s.value >= goal.target);
  if (hit) return localDate(hit.t);
  return current >= goal.target ? since : null; // already there when it was set
}

function compareLast(sessions: Point[]): LastSession {
  const last = sessions[sessions.length - 1];
  const before = sessions.slice(0, -1);
  return { date: localDate(last.t), value: last.value, change: before.length ? last.value - currentLevel(before) : null };
}

function verdictFor({ current, target, projected, rate, weeksLeft, estimated }: {
  current: number; target: number; projected: number; rate: number; weeksLeft: number; estimated: boolean;
}): Verdict {
  if (current >= target && !estimated) return 'achieved';
  if (weeksLeft <= 0) return 'missed';
  if (rate <= 0) return 'stalled';
  if (projected >= target) return 'on-track';
  if (projected - current >= STRETCH_SHARE * (target - current)) return 'stretch';
  return 'unlikely';
}

/** Weeks until the target at this rate (half-week steps, up to two years), or null. */
function weeksToReach(current: number, target: number, rate: number): number | null {
  if (rate <= 0 || current >= target) return null;
  for (let w = 0.5; w <= 104; w += 0.5) if (current + rate * gainCurve(w) >= target) return w;
  return null;
}
