// Everything that differs between measures, in one place. Adding a measure means adding an entry
// here (and to Metric in shared/api.ts); the rest of the forecast doesn't change.
import type { Metric, Plan } from './types.ts';

/** Epley: estimated 1-rep max from weight × reps. A single is the weight itself. */
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

const roundTo = (step: number) => (v: number) => Math.round(v / step) * step;

/** The weight that gives this 1RM in a set of `reps`, to the nearest 2.5 kg. */
const kgFor = (value: number, reps: number) => roundTo(2.5)(value / (1 + reps / 30));

export interface MetricRules {
  unit: string;
  /** How results are shown: whole reps, or the nearest 0.5 kg. */
  round: (v: number) => number;
  /** Suggested targets are multiples of this. */
  targetStep: number;
  /** One working set's value for this measure, or null if the set doesn't count. */
  valueOf: (set: { reps: number; weight_kg: number | null }) => number | null;
  /** Progress per week assumed when there's too little data: deliberately modest. */
  typicalRate: (current: number) => number;
  /** How to train to reach `value`. */
  plan: (value: number) => Plan;
  /** The session value that ticks off a target of `value`: doing the plan's set always counts. */
  doneAt: (value: number) => number;
  /** How far from the planned path still counts as on plan. */
  onPathMargin: (expected: number) => number;
  /** What grows in step with strength: +1% is the same gain for anyone, at any level. */
  strength: (value: number) => number;
  /** The most an estimate from a related exercise may claim. */
  maxEstimate: number;
}

/** A level as it's shown. An estimate can be below zero reps: strength still missing for the first one. */
export const shownLevel = (value: number, metric: Metric) => Math.max(0, METRICS[metric].round(value));

export const METRICS: Record<Metric, MetricRules> = {
  reps: {
    unit: 'reps',
    round: Math.round,
    targetStep: 1,
    valueOf: (s) => s.reps,
    typicalRate: (current) => Math.min(2, Math.max(0.5, current * 0.05)),
    plan: (value) => {
      const top = shownLevel(value, 'reps');
      return { metric: 'reps', top, backOff: Math.max(1, Math.round(top * 0.65)) }; // 1 max set, then ~65%
    },
    doneAt: Math.round,
    onPathMargin: () => 1,
    strength: (reps) => 30 + reps, // Epley: the 1RM is load × (30 + reps) / 30
    maxEstimate: 50, // Epley turned around gives absurd rep counts for light exercises
  },
  e1rm: {
    unit: 'kg',
    round: roundTo(0.5),
    targetStep: 2.5,
    // e1RM is unreliable past ~12 reps, and needs a weight.
    valueOf: (s) => (s.weight_kg && s.reps <= 12 ? e1rm(s.weight_kg, s.reps) : null),
    typicalRate: (current) => current * 0.0075, // ~0.75% of 1RM per week
    plan: (value) => ({ metric: 'e1rm', kgFor5: kgFor(value, 5), kgFor3: kgFor(value, 3) }),
    // Plates round the planned weight, sometimes to just under the target.
    doneAt: (value) => Math.min(value, e1rm(kgFor(value, 5), 5), e1rm(kgFor(value, 3), 3)),
    onPathMargin: (expected) => expected * 0.015,
    strength: (kg) => kg,
    maxEstimate: Infinity,
  },
};
