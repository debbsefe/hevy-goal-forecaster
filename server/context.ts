// What every route gets: the app's config and the services built from it (see app.ts).
import type { HevyConfig } from './integrations/hevy/types.ts';
import type { Sessions } from './services/sessions.ts';
import type { Login } from './services/login.ts';
import type { WorkoutStore } from './services/workouts.ts';
import type { createExerciseLibrary } from './services/exercises.ts';
import type { BodyweightStore } from './services/bodyweight.ts';
import type { Account } from './services/account.ts';

export interface AppConfig extends HevyConfig {
  appUrl: string;
  maxSessions?: number;
  /** How long a user's workouts count as fresh before asking Hevy for changes (default 60 s). */
  syncFreshMs?: number;
}

export interface AppContext {
  cfg: AppConfig;
  /** Hevy login is configured (HEVY_CLIENT_ID + HEVY_CLIENT_SECRET). Otherwise the personal API key is used. */
  oauthEnabled: boolean;
  sessions: Sessions;
  login: Login;
  account: Account;
  workouts: WorkoutStore;
  bodyweight: BodyweightStore;
  exercises: ReturnType<typeof createExerciseLibrary>;
}
