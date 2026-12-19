import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createSessions, TTL, type Tokens } from '../server/services/sessions.ts';

// Just enough of a response and a request for the session store.
type FakeRes = ServerResponse & { headers: Record<string, string> };
const fakeRes = () => {
  const headers: Record<string, string> = {};
  return { setHeader: (k: string, v: string) => { headers[k] = v; }, headers } as unknown as FakeRes;
};
const reqFor = (res: FakeRes) => ({ headers: { cookie: res.headers['set-cookie'].split(';')[0] } }) as IncomingMessage;

test('the session store never grows past its cap', () => {
  const sessions = createSessions({ maxSessions: 50 });
  for (let i = 0; i < 1000; i++) sessions.create(fakeRes(), {}, TTL.login);
  assert.equal(sessions.size(), 50);
});

test('when full, signed-in sessions are kept and anonymous ones are dropped first', () => {
  const sessions = createSessions({ maxSessions: 3 });
  const userRes = fakeRes();
  sessions.create(userRes, { tokens: { userId: 'u1' } as Tokens }, TTL.user); // oldest
  for (let i = 0; i < 10; i++) sessions.create(fakeRes(), {}, TTL.login);
  assert.ok(sessions.get(reqFor(userRes))?.tokens, 'signed-in session survived');
});

test('expired sessions are not returned', () => {
  const sessions = createSessions();
  const res = fakeRes();
  sessions.create(res, {}, -1);
  assert.equal(sessions.get(reqFor(res)), null);
});
