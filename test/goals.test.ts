import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeGoalFor, goalKey, mergeImported, putGoals, readBest, readSavedGoals, restoreGoals, sameGoal, settleStart, startGoal, type Goal, type SavedGoal,
} from '../src/features/goals/model/goals.ts';
import type { Estimate } from '../src/features/forecast/index.ts';

const typed: Estimate = { typed: true, level: 10, rate: 0.5 };
const g: Goal = { exerciseId: 'T1', metric: 'reps', target: 50, deadline: '2027-02-13' };

test('same exercise and measure share a key; target and deadline decide sameGoal', () => {
  assert.equal(goalKey(g), goalKey({ ...g, metric: 'reps' }));
  assert.ok(sameGoal(g, { ...g }));
  assert.ok(!sameGoal(g, { ...g, target: 60 }));
  assert.ok(!sameGoal(g, { ...g, deadline: '2027-03-01' }));
  assert.ok(!sameGoal(g, { ...g, metric: 'e1rm' }));
});

test('changing a goal keeps its id but starts it again from the current level', () => {
  const saved = startGoal(g, { title: 'Push Up', currentLevel: 30, now: 1 });
  const changed = startGoal({ ...saved, target: 45 }, { title: 'Push Up', currentLevel: 33, id: saved.id, now: 9 });
  assert.deepEqual([changed.id, changed.target, changed.baseline, changed.createdAt], [saved.id, 45, 33, 9]);
});

test('a reached goal does not block a new one for the same exercise', () => {
  const saved = startGoal(g, { title: 'Push Up', currentLevel: 30, now: 1 });
  assert.equal(activeGoalFor([saved], g)?.id, saved.id);
  assert.equal(activeGoalFor([{ ...saved, reachedOn: '2027-01-05' }], g), null);
});

test('goals saved before ids existed still load; broken ones are left out', () => {
  const old = { ...g, title: 'Push Up', createdAt: 5, baseline: 20 };
  assert.deepEqual(readSavedGoals([old, null, 'x', { ...old, target: '50' }, { ...old, deadline: 'soon' }, { ...old, metric: 'miles' }]),
    [{ ...old, id: 'T1:reps:5' }]);
  assert.deepEqual(readSavedGoals({ goals: [] }), []);
});

const saved = (id: string, over: Partial<SavedGoal> = {}): SavedGoal =>
  ({ ...startGoal(g, { title: 'Push Up', currentLevel: 30, id, now: 1 }), ...over });
const ids = (goals: SavedGoal[] | null) => goals?.map((x) => x.id);

test('impossible numbers and days are left out', () => {
  assert.deepEqual(readSavedGoals([saved('a', { target: Infinity }), saved('b', { deadline: '2027-02-30' })]), []);
  assert.deepEqual(readSavedGoals([saved('c', { reachedOn: '2027-99-99' })]), [saved('c')]);
  assert.deepEqual(readSavedGoals([saved('d', { deadline: '2028-02-29', reachedOn: '2027-01-05' })]).length, 1);
});

test('an id is only ever stored once', () => {
  assert.deepEqual(putGoals([saved('a')], [saved('a', { target: 60 }), saved('a', { target: 70 })]), [saved('a', { target: 70 })]);
  assert.deepEqual(ids(putGoals([saved('a'), saved('b')], [saved('c')], 'a')), ['b', 'c']);
});

test('undo puts goals back, unless a newer active goal took their place', () => {
  assert.deepEqual(ids(restoreGoals([], [saved('a')])), ['a']);
  assert.equal(restoreGoals([saved('newer')], [saved('a')]), null);
  assert.deepEqual(ids(restoreGoals([saved('newer')], [saved('a')], 'newer')), ['a']); // undoing that very goal
  assert.deepEqual(ids(restoreGoals([saved('newer')], [saved('a', { reachedOn: '2027-01-05' })])), ['newer', 'a']);
});

test('importing keeps one active goal per exercise and measure', () => {
  const both = mergeImported([], [saved('a'), saved('b'), saved('c', { reachedOn: '2027-01-05' }), saved('d', { metric: 'e1rm' })]);
  assert.deepEqual([ids(both.goals), both.count], [['a', 'c', 'd'], 3]);
  assert.deepEqual(mergeImported([saved('mine')], [saved('a')]), { goals: [saved('mine')], count: 0 });
});

test('importing an older copy keeps a goal reached, unless it was started again', () => {
  const reached = saved('a', { reachedOn: '2027-01-05' });
  assert.deepEqual(mergeImported([reached], [saved('a')]).goals, [reached]);
  assert.equal(mergeImported([reached], [saved('a', { createdAt: 2 })]).goals[0].reachedOn, undefined);
});

test('a number given as the level is saved, and replaced by the first logged set', () => {
  const goal = startGoal(g, { title: 'Push Up', currentLevel: 10, estimate: typed });
  assert.deepEqual(readSavedGoals(JSON.parse(JSON.stringify([goal]))), [goal]);
  assert.equal(readSavedGoals([{ ...goal, estimate: { level: 10, rate: 0.5 } }])[0].estimate, undefined); // from nowhere
  const settled = settleStart(goal, [{ date: new Date().toISOString(), reps: 14, weight_kg: null, set_type: 'normal' }]);
  assert.deepEqual([settled.baseline, settled.estimate], [14, undefined]);
});

test('"your best right now" has to be a usable number', () => {
  assert.deepEqual(['', ' ', 'x', '-1', '0', '12', '5000'].map((t) => readBest(t, 'reps')), [null, null, null, null, 0, 12, null]);
  assert.deepEqual([readBest('0', 'e1rm'), readBest('62.5', 'e1rm')], [null, 62.5]);
});
