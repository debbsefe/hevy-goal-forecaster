import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExerciseSummary } from '../shared/api.ts';
import { alikeByMuscle, muscleMatch } from '../src/features/forecast/estimate/muscles.ts';

const ex = (id: string, primaryMuscle: string | null, secondaryMuscles: string[] = [], over: Partial<ExerciseSummary> = {}): ExerciseSummary =>
  ({ id, title: id, metric: 'e1rm', primaryMuscle, secondaryMuscles, equipment: null, custom: false, lastDone: '2026-12-01T10:00:00Z', ...over });

test('the main muscle has to be the same; shared helping muscles make it closer', () => {
  const press = ex('a', 'chest', ['triceps', 'shoulders']);
  assert.equal(muscleMatch(press, ex('b', 'chest', ['shoulders', 'triceps'])), 1);
  assert.equal(muscleMatch(press, ex('b', 'chest', ['triceps'])), 0.75);
  assert.equal(muscleMatch(press, ex('b', 'chest')), 0.5);
  assert.equal(muscleMatch(press, ex('b', 'triceps', ['chest'])), 0);
  assert.equal(muscleMatch(ex('a', null), ex('b', null)), 0);
  assert.equal(muscleMatch(ex('a', 'full_body'), ex('b', 'full_body')), 0);
});

test('only logged exercises in the same measure count, the closest and most recent first', () => {
  const mine = ex('mine', 'chest', ['triceps'], { custom: true, lastDone: null });
  const all = [mine, ex('fly', 'chest'), ex('old', 'chest', ['triceps'], { lastDone: '2026-01-01T10:00:00Z' }), ex('new', 'chest', ['triceps']),
    ex('never', 'chest', ['triceps'], { lastDone: null }), ex('reps', 'chest', ['triceps'], { metric: 'reps' }), ex('curl', 'biceps')];
  assert.deepEqual(alikeByMuscle(mine, 'e1rm', all).map((e) => e.id), ['new', 'old', 'fly']);
  assert.equal(alikeByMuscle(mine, 'e1rm', Array.from({ length: 9 }, (_, i) => ex(`c${i}`, 'chest'))).length, 5);
});
