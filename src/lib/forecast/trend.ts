// How fast someone improves (a straight line through recent weeks) and how that slows over time.
import type { Trend, WeekPoint } from './types.ts';

/** Weeks of history the trend looks at. */
export const TREND_WEEKS = 8;
const SLOWDOWN_WEEKS = 52;

/** Least-squares straight line through weekly bests: slope = change per week. */
export function linearFit(points: WeekPoint[]): Trend {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.value, 0) / n;
  let sxy = 0, sxx = 0;
  for (const p of points) { sxy += (p.x - mx) * (p.value - my); sxx += (p.x - mx) ** 2; }
  const slope = sxx ? sxy / sxx : 0;
  return { slope, intercept: my - slope * mx };
}

/**
 * Progress slows over time: weeks of training count as gainCurve(weeks) weeks at the current rate.
 * About 2/3 of the straight-line gain after 6 months, 1/2 after a year.
 */
export const gainCurve = (weeks: number) => (weeks <= 0 ? 0 : weeks / (1 + weeks / SLOWDOWN_WEEKS));
