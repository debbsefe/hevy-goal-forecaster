// The forecast for one goal. Method, kept simple and explainable:
// 1. One number per session, best per week (history.ts).
// 2. A straight trend through the last 8 weeks gives a rate per week (trend.ts); with under 3 weeks
//    of data, a typical rate for the measure instead (metrics.ts), at low confidence.
// 3. The rate is projected to the deadline with progress slowing over time (gainCurve).
// 4. The verdict compares that projection with the target.
import type { HistorySet } from '../../../shared/api.ts';
import { DAY, deadlineEnd, localDate, WEEK } from './dates.ts';
import { sessionValues, weeklyBests } from './history.ts';
import { METRICS } from './metrics.ts';
import { checkpoints, tracking } from './plan.ts';
import { gainCurve, linearFit, TREND_WEEKS } from './trend.ts';
import type { Confidence, Forecast, ForecastError, GoalInput, Note, Point, Verdict } from './types.ts';

/** Share of the gap the projection must cover for "stretch" rather than "unlikely". */
const STRETCH_SHARE = 0.7;

export function forecast(sets: HistorySet[], goal: GoalInput, now = Date.now()): Forecast | { error: ForecastError } {
  const { metric, target } = goal;
  const rules = METRICS[metric];
  if (!sets.length) return { error: 'no-history' };
  const sessions = sessionValues(sets, metric);
  if (!sessions.length) {
    const hasWorkingSets = sets.some((s) => s.set_type !== 'warmup' && s.reps);
    return { error: metric === 'e1rm' && hasWorkingSets ? 'no-weighted-sets' : 'no-sets' };
  }

  const last = sessions[sessions.length - 1];
  const daysSinceLast = Math.floor((now - last.t) / DAY);
  const current = currentLevel(sessions);

  const weekly = weeklyBests(sessions, now);
  const recent = weekly.filter((p) => p.x > -TREND_WEEKS);
  const fit = recent.length >= 3 ? linearFit(recent) : null;
  const rate = fit ? fit.slope : rules.typicalRate(current);
  const confidence: Confidence = !fit ? 'low' : recent.length >= 6 ? 'good' : 'fair';

  const weeksLeft = Math.max(0, (deadlineEnd(goal.deadline) - now) / WEEK);
  const projected = current + Math.max(0, rate) * gainCurve(weeksLeft);
  const neededPerWeek = weeksLeft > 0 ? (target - current) / weeksLeft : Infinity;
  const eta = weeksToReach(current, target, rate);

  const notes: Note[] = [];
  if (confidence === 'low') notes.push({ kind: 'little-data', weeks: recent.length, trendWeeks: TREND_WEEKS });
  if (daysSinceLast > 21) notes.push({ kind: 'long-break', days: daysSinceLast });
  if (rate <= 0 && confidence !== 'low') notes.push({ kind: 'flat', trendWeeks: TREND_WEEKS });

  return {
    metric, target, current: rules.round(current), currentRaw: current,
    rate, confidence, weeksLeft, neededPerWeek,
    projected: rules.round(projected),
    verdict: verdictFor({ current, target, projected, rate, weeksLeft }),
    etaDate: eta != null ? localDate(now + eta * WEEK) : null,
    sessions, weekly, fit, daysSinceLast, notes,
    checkpoints: checkpoints(current, goal, now),
    tracking: tracking(current, goal, now),
  };
}

/** Current level: the best session in the 14 days up to the latest one. */
function currentLevel(sessions: Point[]) {
  const last = sessions[sessions.length - 1];
  return Math.max(...sessions.filter((s) => s.t >= last.t - 14 * DAY).map((s) => s.value));
}

function verdictFor({ current, target, projected, rate, weeksLeft }: {
  current: number; target: number; projected: number; rate: number; weeksLeft: number;
}): Verdict {
  if (current >= target) return 'achieved';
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
