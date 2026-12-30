// What the services need from a workout app, in our own words. The services depend on this
// interface only; integrations/hevy/provider.ts implements it for Hevy (URLs, paging, response shapes).
import type { Session, Tokens } from './sessions.ts';

export interface WorkoutSet {
  type: string; // normal | warmup | dropset | failure
  reps: number | null;
  weightKg: number | null;
}

export interface WorkoutExercise {
  templateId: string | null;
  title: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  startTime: string; // ISO
  exercises: WorkoutExercise[];
}

export type WorkoutChange = { kind: 'updated'; workout: Workout } | { kind: 'deleted'; id: string };

/** An exercise from the app's library, or one of the user's custom exercises. */
export interface ExerciseTemplate {
  id: string;
  title: string;
  /** weight_reps | reps_only | bodyweight_reps | bodyweight_assisted_reps | duration | ... */
  type: string;
  primaryMuscle: string | null;
  secondaryMuscles: string[];
  equipment: string | null;
  custom: boolean;
}

/** Body weight on one day. */
export interface Bodyweight {
  date: string; // YYYY-MM-DD
  kg: number;
}

export interface Page<T> {
  items: T[];
  pageCount: number;
}

/** Signing in with the workout app (OAuth). */
export interface LoginProvider {
  /** Where to send the browser to sign in; the app sends it back to `redirectUri` with `state`. */
  loginUrl(state: string, redirectUri: string): string;
  /** The one-time code from that redirect -> tokens. Throws an AppError if the app refuses it. */
  exchangeCode(code: string): Promise<Tokens>;
}

/**
 * Reads one user's data. `session` is a signed-in user, or null for the personal API key.
 * Errors are AppErrors (login_expired, not_permitted, rate_limited, ...).
 */
export interface WorkoutProvider {
  /** Workouts, newest first. */
  workouts(session: Session | null, page: number): Promise<Page<Workout>>;
  /** Workouts created, changed or deleted since `since`. */
  workoutChanges(session: Session | null, since: Date, page: number): Promise<Page<WorkoutChange>>;
  /** The exercise library plus custom exercises. Throws if a page is missing. */
  exerciseTemplates(session: Session | null, page: number): Promise<Page<ExerciseTemplate>>;
  /** Days with a body weight, in no particular order. `not_permitted` if the user's login doesn't include it. */
  bodyweights(session: Session | null, page: number): Promise<Page<Bodyweight>>;
  /** The personal API key's owner (key mode only). */
  keyOwner(): Promise<string | null>;
}
