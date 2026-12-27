import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeGoalFor, goalKey, readSavedGoals, sameGoal, startGoal, type Goal } from '../src/lib/goals.ts';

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
