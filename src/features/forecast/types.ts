// The forecast's inputs and outputs. Numbers and codes only: the words are in lib/copy.ts.
import type { Metric } from '../../../shared/api.ts';

export type { Metric };
export type Confidence = 'good' | 'fair' | 'low';
export type Verdict = 'on-track' | 'stretch' | 'unlikely' | 'stalled' | 'achieved' | 'missed';

/** Where someone probably is with an exercise they've never logged: worked out from a related one, or their own number. */
export interface Estimate {
  /** The related exercise's title. With `typed`: the one the pace comes from, or none for a typical pace. */
  from?: string;
  /** `level` is the number the user gave as their best right now. */
  typed?: true;
  level: number;
  /** Progress per week. */
  rate: number;
  /** YYYY-MM-DD the related exercise was last done. */
  lastDone?: string;
}

export interface GoalInput {
  metric: Metric;
  target: number;
  deadline: string; // YYYY-MM-DD
  /** Set once the goal is saved: when tracking started and from what level. */
  createdAt?: number;
  baseline?: number;
  /** When the weekly targets start rising, if later than `createdAt` (ms). */
  planFrom?: number;
  /** YYYY-MM-DD the target was first hit. Once reached, a goal stays reached. */
  reachedOn?: string;
  /** Used only while there's no usable history of the exercise itself. */
  estimate?: Estimate;
}

/** Things worth telling the user about the forecast. */
export type Note =
  | { kind: 'estimated'; from?: string; typed?: true; problem: ForecastError }
  | { kind: 'little-data'; weeks: number; trendWeeks: number }
  /** `exercise`: the related one an estimate comes from, if it's that one that wasn't done lately. */
  | { kind: 'long-break'; days: number; exercise?: string }
  | { kind: 'flat' };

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
  /** Null, like lastSession, when the forecast is an estimate. */
  daysSinceLast: number | null;
  notes: Note[];
  checkpoints: Checkpoint[];
  tracking: Tracking | null;
  reachedOn: string | null;
  thisWeek: WeekTarget | null;
  lastSession: LastSession | null;
  /** What the forecast rests on when there's no history of the exercise itself; otherwise null. */
  estimate: Estimate | null;
  /** Why the exercise's own history couldn't be used; null if it was. */
  problem: ForecastError | null;
  /** Sessions in the last 4 weeks. */
  recentSessions: number;
}
