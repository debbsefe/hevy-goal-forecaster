import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUserCache } from '../server/services/userCache.ts';

test('reuses a fresh value, reloads a stale one from the previous value', async () => {
  let t = 0;
  const cache = createUserCache<number>({ now: () => t });
  const loads: (number | undefined)[] = [];
  const load = async (prev: number | undefined) => { loads.push(prev); return (prev ?? 0) + 1; };
  assert.equal(await cache.get('u', 100, load), 1);
  t = 50;
  assert.equal(await cache.get('u', 100, load), 1, 'still fresh');
  t = 150;
  assert.equal(await cache.get('u', 100, load), 2, 'stale: reloaded');
  assert.deepEqual(loads, [undefined, 1]);
});

test('one load at a time per user', async () => {
  const cache = createUserCache<string>();
  let calls = 0;
  const load = async () => { calls++; await new Promise((r) => setTimeout(r, 10)); return 'v'; };
  assert.deepEqual(await Promise.all([cache.get('u', 1000, load), cache.get('u', 1000, load)]), ['v', 'v']);
  assert.equal(calls, 1);
});

test('a failed load keeps nothing new and is tried again next time', async () => {
  const cache = createUserCache<string>();
  await assert.rejects(cache.get('u', 1000, async () => { throw new Error('down'); }));
  assert.equal(await cache.get('u', 1000, async () => 'ok'), 'ok');
});

test('keeps at most maxUsers, dropping the least recently used', async () => {
  const cache = createUserCache<string>({ maxUsers: 2 });
  let loads = 0;
  const load = async () => { loads++; return 'v'; };
  await cache.get('a', 1000, load);
  await cache.get('b', 1000, load);
  await cache.get('a', 1000, load); // a is now most recent
  await cache.get('c', 1000, load); // drops b
  assert.equal(cache.size(), 2);
  await cache.get('a', 1000, load);
  assert.equal(loads, 3, 'a was kept');
  await cache.get('b', 1000, load);
  assert.equal(loads, 4, 'b had been dropped');
});
