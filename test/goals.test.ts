import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalKey, sameGoal, findSaved, toSaved, type Goal } from '../src/lib/goals.ts';

const g: Goal = { exerciseId: 'T1', metric: 'reps', target: 50, deadline: '2027-02-13' };

test('same exercise and measure share a key; target and deadline decide sameGoal', () => {
  assert.equal(goalKey(g), goalKey({ ...g, target: 60 }));
  assert.ok(sameGoal(g, { ...g, target: '50' })); // form values are strings
  assert.ok(!sameGoal(g, { ...g, target: 60 }));
  assert.ok(!sameGoal(g, { ...g, deadline: '2027-03-01' }));
  assert.ok(!sameGoal(g, { ...g, metric: 'e1rm' }));
});

test('findSaved only returns the exact goal', () => {
  const saved = [toSaved(g, { title: 'Push Up', currentLevel: 30, now: 1 })];
  assert.equal(findSaved(saved, g)?.baseline, 30);
  assert.equal(findSaved(saved, { ...g, target: 60 }), null);
});

test('toSaved keeps an existing start point', () => {
  const s = toSaved({ ...g, createdAt: 5, baseline: 20 }, { title: 'Push Up', currentLevel: 30, now: 9 });
  assert.equal(s.createdAt, 5);
  assert.equal(s.baseline, 20);
});
