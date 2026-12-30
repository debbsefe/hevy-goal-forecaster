// Where everything in the charts goes, in pixels. The components only draw it.
import { deadlineEnd, gainCurve, hasRoad, pathFor, valueAt, WEEK, type Forecast } from '../../forecast/index.ts';
import type { SavedGoal } from './goals.ts';

export const CHART = { height: 260, pad: { l: 8, r: 10, t: 30, b: 28 } };
const POINTS = 24;

/** The goal's chart: what's been done, where it leads (`end`, null once it's over), and the plan (null without one). */
export function chartLayout(goal: SavedGoal, r: Forecast, { width: W, nowLabel, now }: { width: number; nowLabel: string; now: number }) {
  const { height: H, pad: P } = CHART;
  const end = deadlineEnd(goal.deadline);
  const ahead = r.verdict !== 'achieved' && end > now;

  const start = Math.min(now - 16 * WEEK, (goal.createdAt ?? now) - 4 * WEEK);
  const sessions = r.sessions.filter((s) => s.t > start);
  // An estimate has no sessions to show, so its chart starts with the goal.
  const t0 = r.estimate ? Math.min(goal.createdAt, now - WEEK) : Math.min(sessions[0]?.t ?? now, now - 4 * WEEK);
  const t1 = ahead ? end : now;
  const values = [...sessions.map((s) => s.value), goal.target, r.currentRaw, ...(ahead ? [r.projectedRaw, goal.baseline] : [])];
  const min = Math.min(...values), max = Math.max(...values);
  const lo = min - Math.max(1, (max - min) * 0.2);
  const x = (t: number) => P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - lo) / (max - lo)) * (H - P.t - P.b);

  const history = [...sessions.map((s) => `${x(s.t)},${y(s.value)}`), `${x(now)},${y(r.currentRaw)}`];
  const forecast = Array.from({ length: POINTS + 1 }, (_, i) => now + ((end - now) * i) / POINTS)
    .map((t) => `${x(t)},${y(r.currentRaw + Math.max(0, r.rate) * gainCurve((t - now) / WEEK))}`).join(' ');

  // The plan from the day the goal was set: under it is behind, over it is ahead.
  const path = pathFor(r.currentRaw, goal, now);
  const planned = ahead && hasRoad(path);
  const planStart = Math.min(end, Math.max(path.start, t0));
  const plan = Array.from({ length: POINTS + 1 }, (_, i) => planStart + ((end - planStart) * i) / POINTS)
    .map((t) => `${x(t)},${y(valueAt(path, t))}`).join(' ');

  const goalY = y(goal.target), nowY = y(r.currentRaw), endY = y(r.projectedRaw);
  // Labels go above their point, or below it where the goal line is in the way.
  const labelY = (at: number) => (at - goalY > 40 || at < goalY ? at - 12 : at + 34);
  // With the plan above it, "Now" goes underneath, clear of the plan's line.
  const nowLabelY = planned && valueAt(path, now) > r.currentRaw ? nowY + 22 : labelY(nowY);
  // It ends at the dot, unless that would push it past the left edge (about 7px a letter).
  const nowAtEdge = x(now) < nowLabel.length * 7;
  const roomForToday = x(now) - x(t0) > 90 && x(t1) - x(now) > 90;

  return {
    from: t0,
    goalY,
    sessions: sessions.map((s) => ({ ...s, x: x(s.t), y: y(s.value) })),
    history: history.join(' '),
    area: `${x(sessions[0]?.t ?? now)},${H - P.b} ${history.join(' ')} ${x(now)},${H - P.b}`,
    now: { x: x(now), y: nowY, labelY: nowLabelY, atEdge: nowAtEdge, roomForToday },
    end: ahead ? { t: end, x: x(end), y: endY, labelY: labelY(endY), forecast } : null,
    plan: planned ? plan : null,
  };
}

export const SPARK = { width: 100, height: 32 };
const SPARK_WEEKS = 12;

/** The last 12 weeks of session bests as a line. Null with too little to draw. */
export function sparkline(r: Forecast, now: number): string | null {
  const from = now - SPARK_WEEKS * WEEK;
  const points = r.sessions.filter((s) => s.t > from);
  if (points.length < 3) return null;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values), t0 = points[0].t;
  // At least a tenth of the level tall, so a wobble of one rep doesn't look like a cliff.
  const range = Math.max(Math.max(...values) - lo, r.currentRaw * 0.1);
  return points.map((p) => `${((p.t - t0) / (points.at(-1)!.t - t0)) * SPARK.width},${SPARK.height - ((p.value - lo) / range) * SPARK.height}`).join(' ');
}
