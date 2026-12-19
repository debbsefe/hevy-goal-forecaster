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

/** GET /api/exercises: one per exercise the user has done, most frequent first. */
export interface ExerciseSummary {
  id: string;
  title: string;
  sessions: number;
  lastDone: string | null;
  hasWeight: boolean;
}

/** GET /api/history/:exerciseId: every logged set of one exercise. */
export interface HistorySet {
  date: string;
  reps: number | null;
  weight_kg: number | null;
  set_type: string;
}

export type ErrorCode =
  | 'not_signed_in'
  | 'login_expired'
  | 'provider_unavailable'
  | 'rate_limited'
  | 'bad_api_key'
  | 'provider_error'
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
