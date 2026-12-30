// Types for talking to Hevy: our config, and the parts of Hevy's responses we use
// (https://api.hevyapp.com/docs). Types only, no code.

export interface HevyAuthConfig {
  authBase: string;
  clientId: string;
  clientSecret: string;
}

export interface HevyApiConfig {
  apiBase: string;
  apiKey: string;
  maxCacheEntries?: number;
}

export type HevyConfig = HevyAuthConfig & HevyApiConfig;

// ----- API responses -----
export interface HevySet {
  type?: string; // normal | warmup | dropset | failure
  reps: number | null;
  weight_kg: number | null;
}
export interface HevyWorkout {
  id: string;
  start_time: string;
  exercises?: { exercise_template_id?: string; title: string; sets?: HevySet[] }[];
}
/** An exercise in Hevy's library, or one of the user's custom exercises (GET /v1/exercise_templates). */
export interface HevyExerciseTemplate {
  id: string;
  title: string;
  /** weight_reps | reps_only | bodyweight_reps | bodyweight_assisted_reps | duration | weight_duration | distance_duration | short_distance_weight */
  type: string;
  primary_muscle_group: string;
  secondary_muscle_groups?: string[];
  equipment?: string;
  is_custom?: boolean;
}
export interface TemplatesPage { page: number; page_count: number; exercise_templates: HevyExerciseTemplate[] }
export interface WorkoutsPage { page: number; page_count: number; workouts: HevyWorkout[] }
/** GET /v1/body_measurements; only what we use. Needs the read-body-measurement permission. */
export interface MeasurementsPage { page: number; page_count: number; body_measurements?: { date: string; weight_kg?: number | null }[] }
export type WorkoutEvent = { type: 'updated'; workout: HevyWorkout } | { type: 'deleted'; id: string };
export interface EventsPage { page: number; page_count: number; events: WorkoutEvent[] }

// ----- OAuth token endpoint (POST /api/token) -----
export interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user_id?: string;
  username?: string;
  profile_pic?: string | null;
  error?: string;
}
