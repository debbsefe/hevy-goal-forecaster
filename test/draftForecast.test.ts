import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExerciseSummary, HistorySet } from '../shared/api.ts';
import { draftForecast, relatedIds, type History } from '../src/features/goals/model/draftForecast.ts';
import { DAY, localDate, WEEK, type Estimate } from '../src/features/forecast/index.ts';
import { RELATIONS } from '../src/features/forecast/estimate/relations.ts';

const NOW = new Date(2026, 11, 24, 12).getTime();
const idOf = (title: string) => RELATIONS.families.flatMap((f) => f.members).find((m) => m.title === title)!.id;
const BENCH = idOf('Bench Press (Barbell)'), PUSH_UP = idOf('Push Up'), INCLINE = idOf('Incline Bench Press (Barbell)');
const set = (reps: number, kg: number | null): HistorySet => ({ date: new Date(NOW - DAY).toISOString(), reps, weight_kg: kg, set_type: 'normal' });
const loaded = (...sets: HistorySet[]): History => ({ sets, error: '' });
const failed: History = { sets: null, error: 'Could not load' };
const exercises = [BENCH, PUSH_UP, INCLINE].map((id): ExerciseSummary => ({
  id, title: id, metric: 'e1rm', primaryMuscle: 'chest', secondaryMuscles: [], equipment: 'barbell', custom: false,
  lastDone: id === BENCH ? new Date(NOW - DAY).toISOString() : null,
}));
const saved: Estimate = { from: 'Bench Press (Barbell)', level: 30, rate: 0.5 };
const pushUp = { exerciseId: PUSH_UP, metric: 'reps' as const };
const goal = { metric: 'reps' as const, target: 40, deadline: localDate(NOW + 12 * WEEK) };
const bench = { [BENCH]: loaded(set(5, 75)) };
const draft = (over: Partial<Parameters<typeof draftForecast>[2]> = {}) =>
  draftForecast(pushUp, goal, { history: loaded(), exercises, related: bench, bodyweightKg: 80, now: NOW, ...over });

test('related histories are loaded only when the exercise has none of its own', () => {
  assert.deepEqual(relatedIds(pushUp, loaded(), exercises), [BENCH]);
  assert.deepEqual(relatedIds(pushUp, loaded(set(12, null)), exercises), []);
  assert.deepEqual(relatedIds(pushUp, undefined, exercises), []);
});

test('its own history comes first', () => {
  const d = draft({ history: loaded(set(12, null)), savedEstimate: saved });
  assert.deepEqual([d.result?.current, d.estimate, d.problem, d.usesBodyweight], [12, null, null, false]);
});

test('without one it is estimated, once body weight is known', () => {
  const asks = draft({ bodyweightKg: null });
  assert.deepEqual([asks.needsBodyweight, asks.result, asks.error], [true, null, '']);
  const d = draft();
  assert.ok(d.usesBodyweight && !d.needsBodyweight && d.result?.estimate === d.estimate && d.estimate);
});

test('it is loading, not missing, until the exercises and related histories are in', () => {
  for (const over of [{ history: undefined }, { exercises: null }, { related: {} }, { bodyweightKg: undefined }]) {
    const d = draft({ ...over, savedEstimate: saved });
    assert.deepEqual([d.loading, d.error, d.result], [true, '', null]);
  }
});

test('a saved estimate is used when none can be worked out', () => {
  for (const over of [{ exercises: [] }, { related: { [BENCH]: failed } }, { bodyweightKg: null }]) {
    const d = draft({ ...over, savedEstimate: saved });
    assert.deepEqual([d.estimate, d.error, d.needsBodyweight, d.result?.current], [saved, '', false, 30]);
  }
});

test('a history that failed to load is reported as that', () => {
  assert.equal(draft({ related: { [BENCH]: failed } }).error, failed.error);
  assert.equal(draft({ history: failed }).error, failed.error);
  assert.match(draft({ exercises: [] }).error, /No history yet/);
});

test('missing history is reported before the goal is complete', () => {
  const d = draftForecast(pushUp, null, { history: loaded(), exercises: [], related: {}, bodyweightKg: null, now: NOW });
  assert.match(d.error, /No history yet/);
  assert.equal(draftForecast({ exerciseId: '', metric: 'reps' }, null, { history: undefined, exercises, related: {}, bodyweightKg: null }).loading, false);
});
