// The WorkoutProvider for Hevy: which endpoints to call, how they page, and how Hevy's responses
// map to our types. Everything Hevy-specific about reading data lives here (auth is in auth.ts,
// HTTP and errors in api.ts).
import { AppError } from '../../errors.ts';
import type { Page, WorkoutProvider, Workout, WorkoutChange, ExerciseTemplate } from '../../services/provider.ts';
import type { HevyApi } from './api.ts';
import type { EventsPage, HevyExerciseTemplate, HevyWorkout, MeasurementsPage, TemplatesPage, WorkoutsPage } from './types.ts';

const WORKOUTS_PER_PAGE = 10;  // Hevy's maximum
const MEASUREMENTS_PER_PAGE = 10; // Hevy's maximum
const TEMPLATES_PER_PAGE = 100; // Hevy's maximum

export function createHevyProvider(api: HevyApi): WorkoutProvider {
  const empty = { items: [], pageCount: 0 };

  return {
    async workouts(session, page) {
      const data = await api.get<WorkoutsPage>(`/v1/workouts?page=${page}&pageSize=${WORKOUTS_PER_PAGE}`, session, { cache: false });
      return data ? { items: data.workouts.map(toWorkout), pageCount: data.page_count || 0 } : empty;
    },

    async workoutChanges(session, since, page) {
      const q = new URLSearchParams({ page: String(page), pageSize: String(WORKOUTS_PER_PAGE), since: since.toISOString() });
      const data = await api.get<EventsPage>(`/v1/workouts/events?${q}`, session, { cache: false });
      if (!data) return empty;
      const items: WorkoutChange[] = (data.events ?? []).map((e) =>
        e.type === 'deleted' ? { kind: 'deleted', id: e.id } : { kind: 'updated', workout: toWorkout(e.workout) });
      return { items, pageCount: data.page_count || 0 };
    },

    async exerciseTemplates(session, page): Promise<Page<ExerciseTemplate>> {
      const data = await api.get<TemplatesPage>(`/v1/exercise_templates?page=${page}&pageSize=${TEMPLATES_PER_PAGE}`, session, { cache: false });
      // A missing page would leave a partial library: fail, so callers don't keep it.
      if (!data) throw new AppError('provider_error', { detail: `exercise templates page ${page} not found` });
      return { items: (data.exercise_templates ?? []).map(toTemplate), pageCount: data.page_count || 0 };
    },

    async bodyweights(session, page) {
      const data = await api.get<MeasurementsPage>(`/v1/body_measurements?page=${page}&pageSize=${MEASUREMENTS_PER_PAGE}`, session, { cache: false });
      if (!data) return empty;
      const items = (data.body_measurements ?? []).flatMap((m) => (m.weight_kg ? [{ date: m.date, kg: m.weight_kg }] : []));
      return { items, pageCount: data.page_count || 0 };
    },

    async keyOwner() {
      return (await api.get<{ data?: { username: string } }>('/v1/user/info', null))?.data?.username ?? null;
    },
  };
}

/** Only what the forecast uses (no notes, media, etc.), so stored workouts stay small. */
function toWorkout(w: HevyWorkout): Workout {
  return {
    id: w.id,
    startTime: w.start_time,
    exercises: (w.exercises ?? []).map((ex) => ({
      templateId: ex.exercise_template_id ?? null,
      title: ex.title,
      sets: (ex.sets ?? []).map((s) => ({ type: s.type ?? 'normal', reps: s.reps ?? null, weightKg: s.weight_kg ?? null })),
    })),
  };
}

function toTemplate(t: HevyExerciseTemplate): ExerciseTemplate {
  return {
    id: t.id,
    title: t.title,
    type: t.type,
    primaryMuscle: t.primary_muscle_group ?? null,
    secondaryMuscles: t.secondary_muscle_groups ?? [],
    equipment: t.equipment ?? null,
    custom: Boolean(t.is_custom),
  };
}
