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
  /** YYYY-MM-DD the target was first hit. Once reached, a goal stays reached. */
  reachedOn?: string;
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

/** What to hit this calendar week, and whether a logged set already did. */
export interface WeekTarget { value: number; plan: Plan; done: boolean }
/** The latest session, compared with the level before it (null when it was the first). */
export interface LastSession { date: string; value: number; change: number | null }
/** The road from where a goal started to its target. */
export interface Path { from: number; start: number; to: number; end: number }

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
  /** The starting rate that would reach the target in time, slowing like `rate` does, so the two compare. */
  neededRate: number;
  projected: number;
  projectedRaw: number;
  verdict: Verdict;
  etaDate: string | null;
  sessions: Point[];
  weekly: WeekPoint[];
  fit: Trend | null;
  daysSinceLast: number;
  notes: Note[];
  checkpoints: Checkpoint[];
  tracking: Tracking | null;
  reachedOn: string | null;
  thisWeek: WeekTarget | null;
  lastSession: LastSession;
  /** Sessions in the last 4 weeks. */
  recentSessions: number;
}
