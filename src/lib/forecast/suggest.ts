// Targets and dates that fit your own pace.
import type { HistorySet } from '../../../shared/api.ts';
import { forecast } from './forecast.ts';
import { METRICS } from './metrics.ts';
import type { Forecast, Metric } from './types.ts';

export interface TargetSuggestion { current: number; target: number }

const roundDown = (value: number, metric: Metric) => {
  const step = METRICS[metric].targetStep;
  return Math.floor(value / step) * step;
};

/** Null when there's no usable history. Always above the current level, even without a rising trend. */
export function suggestTarget(sets: HistorySet[], metric: Metric, deadline: string, now = Date.now()): TargetSuggestion | null {
  const r = forecast(sets, { metric, target: 0, deadline }, now); // level and projection don't depend on the target
  if ('error' in r) return null;
  const nextStep = roundDown(r.currentRaw, metric) + METRICS[metric].targetStep;
  return { current: r.current, target: Math.max(nextStep, roundDown(r.projectedRaw, metric)) };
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
  return { target: target > r.currentRaw && target < r.target ? target : null, deadline: r.etaDate };
}
