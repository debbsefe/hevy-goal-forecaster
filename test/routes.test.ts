import { test } from 'node:test';
import assert from 'node:assert/strict';
import { links, parseRoute } from '../src/lib/routes.ts';

test('links lead to the page they name', () => {
  assert.deepEqual(parseRoute(links.home), { page: 'home' });
  assert.deepEqual(parseRoute(links.goals), { page: 'goals' });
  assert.deepEqual(parseRoute(links.settings), { page: 'settings' });
  assert.deepEqual(parseRoute(links.goal({ id: 'a/b?c:reps:5' })), { page: 'goal', id: 'a/b?c:reps:5' });
});

test('unknown addresses are home', () => {
  for (const hash of ['', '#', '#/nope', '#/goals/', '#/goals/%E0%A4%A']) assert.deepEqual(parseRoute(hash), { page: 'home' });
});
