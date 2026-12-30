import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeExercises } from '../server/services/exercises.ts';
import { searchExercises } from '../src/features/goals/model/exerciseSearch.ts';
import type { ExerciseTemplate, Workout } from '../server/services/provider.ts';

const tpl = (id: string, title: string, type: string, extra: Partial<ExerciseTemplate> = {}): ExerciseTemplate =>
  ({ id, title, type, primaryMuscle: 'chest', secondaryMuscles: ['triceps'], equipment: 'barbell', custom: false, ...extra });
const sets = (reps: number | null, weightKg: number | null) => [{ type: 'normal', reps, weightKg }];

const library = [
  tpl('BP', 'Bench Press (Barbell)', 'weight_reps'),
  tpl('PU', 'Push Up', 'bodyweight_reps', { equipment: 'none' }),
  tpl('DB', 'Bench Press (Dumbbell)', 'weight_reps', { equipment: 'dumbbell' }),
  tpl('PL', 'Plank', 'duration', { primaryMuscle: 'abdominals' }),
  tpl('MY', 'My Cable Fly', 'weight_reps', { custom: true, equipment: 'machine' }),
];
const workouts: Workout[] = [
  { id: 'w1', startTime: '2026-12-01T10:00:00Z', exercises: [{ templateId: 'PU', title: 'Push Up', sets: sets(20, null) }] },
  { id: 'w2', startTime: '2026-12-10T10:00:00Z', exercises: [
    { templateId: 'BP', title: 'Bench Press (Barbell)', sets: sets(5, 80) },
    { templateId: 'PL', title: 'Plank', sets: sets(null, null) },
    { templateId: 'OLD', title: 'Deleted Custom Curl', sets: sets(10, 12) },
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
  const same: Workout[] = [{ id: 'w', startTime: '2026-12-10T10:00:00Z', exercises: [
    { templateId: 'PU', title: 'Push Up', sets: sets(10, null) },
    { templateId: 'BP', title: 'Bench Press (Barbell)', sets: sets(5, 80) },
  ] }];
  assert.deepEqual(mergeExercises(library, same).slice(0, 2).map((e) => e.id), ['BP', 'PU']);
});

test('search finds names in any script', () => {
  const list = mergeExercises([...library, tpl('JP', 'スクワット 2', 'reps_only', { custom: true })], []);
  const g = searchExercises(list, 'スクワット');
  assert.deepEqual([...g.recent, ...g.rest].map((e) => e.id), ['JP']);
});
