// A session that has lost its login must never be served with the personal API key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHevyApi } from '../server/integrations/hevy/api.ts';
import { AppError } from '../server/errors.ts';
import type { Session } from '../server/services/sessions.ts';

test('a session without tokens gets login_expired, and no request is sent with the API key', async () => {
  let fetched = false;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => { fetched = true; return new Response('{}'); }) as typeof fetch;
  try {
    const api = createHevyApi({ apiBase: 'http://hevy.test', apiKey: 'someone-elses-key' }, { accessToken: async () => 'x' });
    const loggedOut: Session = { id: 's1', expires: Date.now() + 1000 };
    await assert.rejects(api.get('/v1/exercise_templates?page=2', loggedOut, { cache: false }),
      (e) => e instanceof AppError && e.code === 'login_expired');
    assert.equal(fetched, false);
  } finally {
    globalThis.fetch = realFetch;
  }
});
