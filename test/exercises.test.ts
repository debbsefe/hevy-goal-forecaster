import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeExercises } from '../server/services/exercises.ts';
import { searchExercises } from '../src/lib/exerciseSearch.ts';
import type { HevyExerciseTemplate, HevyWorkout } from '../server/integrations/hevy/types.ts';

const tpl = (id: string, title: string, type: string, extra: Partial<HevyExerciseTemplate> = {}): HevyExerciseTemplate =>
  ({ id, title, type, primary_muscle_group: 'chest', secondary_muscle_groups: ['triceps'], equipment: 'barbell', is_custom: false, ...extra });

const library = [
  tpl('BP', 'Bench Press (Barbell)', 'weight_reps'),
  tpl('PU', 'Push Up', 'bodyweight_reps', { equipment: 'none' }),
  tpl('DB', 'Bench Press (Dumbbell)', 'weight_reps', { equipment: 'dumbbell' }),
  tpl('PL', 'Plank', 'duration', { primary_muscle_group: 'abdominals' }),
  tpl('MY', 'My Cable Fly', 'weight_reps', { is_custom: true, equipment: 'machine' }),
];
const workouts: HevyWorkout[] = [
  { id: 'w1', start_time: '2026-12-01T10:00:00Z', exercises: [{ exercise_template_id: 'PU', title: 'Push Up', sets: [{ reps: 20, weight_kg: null }] }] },
  { id: 'w2', start_time: '2026-12-10T10:00:00Z', exercises: [
    { exercise_template_id: 'BP', title: 'Bench Press (Barbell)', sets: [{ reps: 5, weight_kg: 80 }] },
    { exercise_template_id: 'PL', title: 'Plank', sets: [{ reps: null, weight_kg: null }] },
    { exercise_template_id: 'OLD', title: 'Deleted Custom Curl', sets: [{ reps: 10, weight_kg: 12 }] },
  ] },
];

test('lists the whole library, recently done first (newest first), then A–Z', () => {
  const ids = mergeExercises(library, workouts).map((e) => e.id);
  assert.deepEqual(ids, ['BP', 'OLD', 'PU', 'DB', 'MY']);
});

test('time and distance exercises are left out, even if done', () => {
  assert.ok(!mergeExercises(library, workouts).some((e) => e.id === 'PL'));
});

test('the measure comes from the exercise type; history-only exercises use their sets', () => {
  const byId = Object.fromEntries(mergeExercises(library, workouts).map((e) => [e.id, e]));
  assert.equal(byId.BP.metric, 'e1rm');
  assert.equal(byId.PU.metric, 'reps');
  assert.equal(byId.OLD.metric, 'e1rm'); // logged with weight
  assert.equal(byId.OLD.primaryMuscle, null);
  assert.equal(byId.MY.custom, true);
  assert.equal(byId.DB.lastDone, null);
  assert.equal(byId.BP.lastDone, '2026-12-10T10:00:00Z');
});

test('search matches word starts across title, muscle and equipment, and keeps the groups', () => {
  const list = mergeExercises(library, workouts);
  const titles = (q: string) => { const g = searchExercises(list, q); return [...g.recent, ...g.rest].map((e) => e.title); };
  assert.deepEqual(titles('bench db'), ['Bench Press (Dumbbell)']);
  assert.deepEqual(titles('push'), ['Push Up']);
  assert.deepEqual(titles('ench'), []); // word starts only
  const g = searchExercises(list, 'bench');
  assert.deepEqual(g.recent.map((e) => e.id), ['BP']);
  assert.deepEqual(g.rest.map((e) => e.id), ['DB']);
});

test('exercises done in the same workout are listed A–Z', () => {
  const same: HevyWorkout[] = [{ id: 'w', start_time: '2026-12-10T10:00:00Z', exercises: [
    { exercise_template_id: 'PU', title: 'Push Up', sets: [{ reps: 10, weight_kg: null }] },
    { exercise_template_id: 'BP', title: 'Bench Press (Barbell)', sets: [{ reps: 5, weight_kg: 80 }] },
  ] }];
  assert.deepEqual(mergeExercises(library, same).slice(0, 2).map((e) => e.id), ['BP', 'PU']);
});

test('search finds names in any script', () => {
  const list = mergeExercises([...library, tpl('JP', 'スクワット 2', 'reps_only', { is_custom: true })], []);
  const g = searchExercises(list, 'スクワット');
  assert.deepEqual([...g.recent, ...g.rest].map((e) => e.id), ['JP']);
});
