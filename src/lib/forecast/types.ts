// The forecast's inputs and outputs. Numbers and codes only: the words are in ../copy.ts.
import type { Metric } from '../../../shared/api.ts';

export type { Metric };
export type Confidence = 'good' | 'fair' | 'low';
export type Verdict = 'on-track' | 'stretch' | 'unlikely' | 'stalled' | 'achieved' | 'missed';

export interface GoalInput {
  metric: Metric;
  target: number;
  deadline: string; // YYYY-MM-DD
  /** Set once the goal is saved: when tracking started and from what level. */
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

/** One session's best: t = ms timestamp. */
export interface Point { t: number; value: number }
/** One week's best: x = weeks from now (0 = this week, negative = past). */
export interface WeekPoint { x: number; value: number }
export interface Trend { slope: number; intercept: number }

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
  fit: Trend | null;
  daysSinceLast: number;
  notes: Note[];
  checkpoints: Checkpoint[];
  tracking: Tracking | null;
}
