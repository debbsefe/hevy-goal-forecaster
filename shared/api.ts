// What our API sends and receives. Used by both the server and the React app, so they can't drift apart.

/** oauth: signed in with Hevy. live: personal API key (one account). signed-out: OAuth on, not connected yet. */
export type Mode = 'oauth' | 'live' | 'signed-out';

export interface User {
  username: string;
  profilePic: string | null;
}

/** GET /api/status */
export interface Status {
  mode: Mode;
  user: User | null;
  oauthEnabled: boolean;
}

/** What a goal measures: most reps in one set, or estimated 1-rep max in kg. */
export type Metric = 'reps' | 'e1rm';

/**
 * GET /api/exercises: every exercise the user can set a goal for (Hevy's library, their custom
 * exercises, and anything in their history), done most recently first, then A–Z.
 */
export interface ExerciseSummary {
  id: string;
  title: string;
  /** The measure to suggest, from the exercise type (weight × reps → 1-rep max, otherwise reps). */
  metric: Metric;
  /** e.g. chest, lats; null for an exercise only known from history. */
  primaryMuscle: string | null;
  secondaryMuscles: string[];
  equipment: string | null;
  custom: boolean;
  /** When it was last done, within the recent workouts the app reads; null if not done. */
  lastDone: string | null;
}

/** GET /api/history/:exerciseId: every logged set of one exercise. */
export interface HistorySet {
  date: string;
  reps: number | null;
  weight_kg: number | null;
  set_type: string;
}

/** GET /api/bodyweight: the latest one in Hevy; null if there's none or this login may not read it. */
export interface BodyweightAnswer {
  kg: number | null;
}

export type ErrorCode =
  | 'not_signed_in'
  | 'login_expired'
  | 'provider_unavailable'
  | 'rate_limited'
  | 'bad_api_key'
  | 'provider_error'
  | 'not_permitted'
  | 'cross_site'
  | 'unknown_host'
  | 'not_found'
  | 'internal';

/** The body of every error response. */
export interface ApiErrorBody {
  code: ErrorCode;
  error: string;
  /** true: send the user back to "Connect with Hevy". */
  reauth: boolean;
}
