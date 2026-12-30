// Targets and dates that fit your own pace.
import type { HistorySet } from '../../../shared/api.ts';
import { deadlineEnd, WEEK } from './dates.ts';
import { levelFrom, project } from './level.ts';
import { METRICS, shownLevel } from './metrics.ts';
import type { Estimate, Forecast, Metric } from './types.ts';

export interface TargetSuggestion { current: number; target: number }

const roundDown = (value: number, metric: Metric) => {
  const step = METRICS[metric].targetStep;
  return Math.floor(value / step) * step;
};

/** Null when there's no usable history. Always above the current level, even without a rising trend. */
export function suggestTarget(
  sets: HistorySet[], metric: Metric, deadline: string,
  { now = Date.now(), estimate }: { now?: number; estimate?: Estimate } = {},
): TargetSuggestion | null {
  const logged = levelFrom(sets, metric, now);
  const current = logged?.current ?? estimate?.level, rate = logged?.rate ?? estimate?.rate;
  if (current === undefined || rate === undefined) return null;
  const { targetStep } = METRICS[metric];
  const projected = project(current, rate, (deadlineEnd(deadline) - now) / WEEK);
  return { current: shownLevel(current, metric), target: Math.max(targetStep, roundDown(current, metric) + targetStep, roundDown(projected, metric)) };
}

export interface Alternatives {
  /** The best round target your pace reaches by the same date. */
  target: number | null;
  /** When your pace reaches the same target. */
  deadline: string | null;
}

/** For a goal that isn't on track: how to change it so it is. Null parts mean there's no such change. */
export function alternatives(r: Forecast): Alternatives {
  if (r.verdict === 'on-track' || r.verdict === 'achieved') return { target: null, deadline: null };
  const target = roundDown(r.projectedRaw, r.metric);
  return { target: target > Math.max(0, r.currentRaw) && target < r.target ? target : null, deadline: r.etaDate };
}
