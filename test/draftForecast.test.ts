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
});

test('with nothing related logged it asks for a number, before the goal is complete too', () => {
  const d = draftForecast(pushUp, null, { history: loaded(), exercises: [], related: {}, bodyweightKg: null, now: NOW });
  assert.deepEqual([d.asksLevel, d.error, d.result, d.problem], [true, '', null, 'no-history']);
  assert.equal(draftForecast({ exerciseId: '', metric: 'reps' }, null, { history: undefined, exercises, related: {}, bodyweightKg: null }).loading, false);
});

test('the number given makes a rough forecast at a typical pace', () => {
  const d = draft({ exercises: [], related: {}, level: 10 });
  assert.deepEqual([d.result?.current, d.result?.confidence, d.estimate], [10, 'low', { typed: true, level: 10, rate: 0.5 }]);
  assert.equal(draft({ exercises: [], related: {}, level: 0 }).result?.current, 0); // no reps yet
});

test('a measure the table does not convert asks for a number, and takes the pace of the same muscle', () => {
  const weighted = { exerciseId: PUSH_UP, metric: 'e1rm' as const };
  assert.deepEqual(relatedIds(weighted, loaded(), exercises), [BENCH]);
  const rising: History = loaded(...Array.from({ length: 6 }, (_, i) => ({ ...set(1, 100 - i), date: new Date(NOW - (7 * i + 1) * DAY).toISOString() })));
  const d = draftForecast(weighted, { ...goal, metric: 'e1rm' }, { history: loaded(set(12, null)), exercises, related: { [BENCH]: rising }, bodyweightKg: null, level: 20, now: NOW });
  assert.deepEqual([d.asksLevel, d.problem, d.estimate?.from], [true, 'no-weighted-sets', BENCH]);
  assert.ok(Math.abs(d.estimate!.rate - 0.2) < 0.01); // 1% a week, of 20 kg
});

test('a custom exercise finds its pace by muscle; without a usable one it is typical', () => {
  const custom: ExerciseSummary = { ...exercises[0], id: 'MINE', title: 'My Press', custom: true, lastDone: null };
  const subject = { exerciseId: 'MINE', metric: 'e1rm' as const };
  const all = [...exercises, custom];
  assert.deepEqual(relatedIds(subject, loaded(), all), [BENCH]);
  for (const history of [failed, loaded(set(5, 75))]) { // didn't load, or too little for a trend
    const d = draftForecast(subject, { ...goal, metric: 'e1rm' }, { history: loaded(), exercises: all, related: { [BENCH]: history }, bodyweightKg: null, level: 40, now: NOW });
    assert.deepEqual([d.error, d.estimate], ['', { typed: true, level: 40, rate: 0.3 }]);
  }
});

test('a goal set on a number keeps it, with its pace, until the number changes', () => {
  const typed: Estimate = { typed: true, from: 'Dips', level: 10, rate: 0.7 };
  assert.equal(draft({ savedEstimate: typed, level: 10 }).estimate, typed); // though bench press could be converted
  assert.equal(draft({ savedEstimate: typed, level: 12 }).estimate?.level, 12);
  assert.ok(draft({ savedEstimate: typed, level: null }).asksLevel);
});
