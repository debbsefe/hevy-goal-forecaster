// What every route gets: the app's config and the services built from it (see app.ts).
import type { HevyConfig } from './integrations/hevy/types.ts';
import type { HevyAuth } from './integrations/hevy/auth.ts';
import type { HevyApi } from './integrations/hevy/api.ts';
import type { createSessions } from './services/sessions.ts';
import type { createWorkoutStore } from './services/workouts.ts';
import type { createExerciseLibrary } from './services/exercises.ts';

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
  sessions: ReturnType<typeof createSessions>;
  hevyAuth: HevyAuth;
  hevy: HevyApi;
  workouts: ReturnType<typeof createWorkoutStore>;
  exercises: ReturnType<typeof createExerciseLibrary>;
}
