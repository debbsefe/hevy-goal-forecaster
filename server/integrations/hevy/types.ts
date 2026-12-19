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
export interface WorkoutsPage { page: number; page_count: number; workouts: HevyWorkout[] }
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
