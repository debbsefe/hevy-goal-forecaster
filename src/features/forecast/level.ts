// How strong someone is now and how fast they improve, from their logged sets. Nothing about goals.
import type { HistorySet } from '../../../shared/api.ts';
import { currentLevel, sessionValues, weeklyBests } from './history.ts';
import { METRICS } from './metrics.ts';
import { gainCurve, linearFit, TREND_WEEKS } from './trend.ts';
import type { Confidence, Metric, Point, Trend, WeekPoint } from './types.ts';

export interface Level {
  current: number;
  /** Progress per week; zero or less when it isn't rising. */
  rate: number;
  confidence: Confidence;
  sessions: Point[];
  weekly: WeekPoint[];
  /** Weeks with data in the period the trend looks at. */
  recentWeeks: number;
  /** Null with too few weeks for a trend: `rate` is then a typical one. */
  fit: Trend | null;
}

/** Null without a usable session. */
export function levelFrom(sets: HistorySet[], metric: Metric, now: number): Level | null {
  const sessions = sessionValues(sets, metric);
  if (!sessions.length) return null;
  const current = currentLevel(sessions);
  const weekly = weeklyBests(sessions, now);
  const recent = weekly.filter((p) => p.x > -TREND_WEEKS);
  const fit = recent.length >= 3 ? linearFit(recent) : null;
  return {
    current, sessions, weekly, fit,
    rate: fit ? fit.slope : METRICS[metric].typicalRate(current),
    confidence: !fit ? 'low' : recent.length >= 6 ? 'good' : 'fair',
    recentWeeks: recent.length,
  };
}

/** The level after some weeks at this rate, with progress slowing over time. It never drops. */
export const project = (current: number, rate: number, weeks: number) => current + Math.max(0, rate) * gainCurve(weeks);
