// End-to-end OAuth flow against a fake Hevy (token endpoint + API), no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type RequestListener, type Server } from 'node:http';
import { createApp } from '../server/app.ts';

const listen = (handler: RequestListener) => new Promise<Server>((resolve) => {
  const srv = createServer(handler).listen(0, '127.0.0.1', () => { srv.unref(); resolve(srv); });
});
const base = (srv: Server) => `http://127.0.0.1:${(srv.address() as { port: number }).port}`;

// ----- fake Hevy -----
const hevy = {
  tokenCalls: [] as Record<string, string>[], apiAuth: [] as (string | undefined)[], calls: [] as string[],
  events: [] as unknown[], weights: [] as { date: string; weight_kg: number | null }[][], weightsForbidden: false, templatesForbidden: false, templatesMissingPage: false, refreshFails: false, refreshDown: false, expiresIn: 3600, n: 0, users: 0,
};
let hevySrv: Server, appSrv: Server, APP: string;

async function readBody(req: IncomingMessage) {
  let b = '';
  for await (const c of req) b += c;
  return new URLSearchParams(b);
}

await (async () => {
  hevySrv = await listen(async (req, res) => {
    const json = (status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.url === '/api/token' && req.method === 'POST') {
      const p = await readBody(req);
      hevy.tokenCalls.push(Object.fromEntries(p));
      if (p.get('client_id') !== 'cid' || p.get('client_secret') !== 'secret') return json(401, { error: 'invalid_client' });
      if (p.get('grant_type') === 'authorization_code') {
        const code = p.get('code') ?? '';
        // Logins whose token response has no user_id (to prove users never share cache entries)
        if (code.startsWith('noid-')) return json(200, { access_token: `na${code.slice(5)}`, refresh_token: 'rx', expires_in: 3600 });
        if (p.get('code') !== 'good-code') return json(400, { error: 'invalid_grant' });
        return json(200, { access_token: 'a0', refresh_token: 'r0', expires_in: hevy.expiresIn, token_type: 'Bearer', user_id: `u${++hevy.users}`, username: 'jane_lifts', profile_pic: null });
      }
      if (p.get('grant_type') === 'refresh_token') {
        if (hevy.refreshFails) return json(400, { error: 'invalid_grant' });
        if (hevy.refreshDown) return json(503, { error: 'temporarily_unavailable' });
        hevy.n++;
        return json(200, { access_token: `a${hevy.n}`, refresh_token: `r${hevy.n}`, expires_in: hevy.expiresIn, token_type: 'Bearer' });
      }
    }
    const url = req.url ?? '';
    if (url.startsWith('/v1/')) {
      hevy.apiAuth.push(req.headers.authorization);
      hevy.calls.push(`${req.headers.authorization} ${url}`);
      if (req.headers.authorization === 'Bearer na3') { res.writeHead(200); return res.end('not json'); }
      if (url.startsWith('/v1/exercise_templates') && hevy.templatesForbidden) return json(403, { error: 'forbidden' });
      if (url.startsWith('/v1/exercise_templates') && hevy.templatesMissingPage && url.includes('page=2')) return json(404, {});
      if (url.startsWith('/v1/exercise_templates')) {
        const page = Number(new URL(url, 'http://x').searchParams.get('page'));
        const all = [
          { id: 'T1', title: 'Push Up', type: 'bodyweight_reps', primary_muscle_group: 'chest', equipment: 'none' },
          { id: 'T2', title: 'Bench Press (Barbell)', type: 'weight_reps', primary_muscle_group: 'chest', equipment: 'barbell' },
          { id: 'T3', title: 'Running', type: 'distance_duration', primary_muscle_group: 'cardio', equipment: 'none' },
        ];
        return json(200, { page, page_count: 2, exercise_templates: page === 1 ? all.slice(0, 2) : all.slice(2) });
      }
      if (url.startsWith('/v1/body_measurements')) {
        if (hevy.weightsForbidden) return json(403, { error: 'forbidden' });
        const page = Number(new URL(url, 'http://x').searchParams.get('page'));
        return json(200, { page, page_count: hevy.weights.length, body_measurements: hevy.weights[page - 1] ?? [] });
      }
      if (url.startsWith('/v1/workouts/events')) return json(200, { page: 1, page_count: 1, events: hevy.events });
      if (url.startsWith('/v1/workouts') && req.headers.authorization === 'Bearer na2') {
        return json(200, { page: 1, page_count: 1, workouts: [{ id: 'w9', start_time: '2026-12-01T10:00:00Z', exercises: [{ exercise_template_id: 'T9', title: 'Squat', sets: [{ type: 'normal', reps: 5, weight_kg: 100 }] }] }] });
      }
      if (url.startsWith('/v1/workouts')) {
        return json(200, { page: 1, page_count: 1, workouts: [{ id: 'w1', start_time: '2026-12-01T10:00:00Z', exercises: [{ exercise_template_id: 'T1', title: 'Push Up', sets: [{ type: 'normal', reps: 20, weight_kg: null }] }] }] });
      }
    }
    json(404, {});
  });

  // syncFreshMs 0: every request asks Hevy for changes, so the tests see each call.
  const cfg = { appUrl: 'http://app.test', clientId: 'cid', clientSecret: 'secret', apiKey: '', apiBase: base(hevySrv), authBase: base(hevySrv), syncFreshMs: 0 };
  appSrv = await listen(createApp(cfg, { serveStatic: (u, q, res) => { res.writeHead(200); res.end('page'); } }));
  APP = base(appSrv);
})();

after(() => { for (const s of [appSrv, hevySrv]) { s.closeAllConnections(); s.close(); } });

// ----- tiny cookie-keeping client -----
function client() {
  let cookie = '';
  const c = async (path: string, opts: RequestInit & { headers?: Record<string, string> } = {}) => {
    const res = await fetch(APP + path, { redirect: 'manual', ...opts, headers: { cookie, ...(opts.headers || {}) } });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0]; // "name=" clears it
    return res;
  };
  c.cookie = () => cookie;
  return c;
}

async function signIn(c: ReturnType<typeof client>, code = 'good-code') {
  const login = await c('/auth/login');
  const state = new URL(login.headers.get('location')!).searchParams.get('state');
  return c(`/auth/callback?code=${code}&state=${state}`);
}

test('signed out by default, data endpoints refuse', async () => {
  const c = client();
  assert.equal((await (await c('/api/status')).json()).mode, 'signed-out');
  const r = await c('/api/exercises');
  assert.equal(r.status, 401);
  assert.equal((await r.json()).reauth, true);
});

test('login redirects to Hevy with client id, redirect URI and a state', async () => {
  const r = await client()('/auth/login');
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get('location')!);
  assert.equal(loc.pathname, '/oauth/authorize');
  assert.equal(loc.searchParams.get('client_id'), 'cid');
  assert.equal(loc.searchParams.get('redirect_uri'), 'http://app.test/auth/callback');
  assert.ok(loc.searchParams.get('state')!.length >= 20);
  assert.match(r.headers.get('set-cookie')!, /HttpOnly; SameSite=Lax/);
});

test('wrong state is rejected and the state cannot be reused', async () => {
  const c = client();
  const login = await c('/auth/login');
  const state = new URL(login.headers.get('location')!).searchParams.get('state');
  assert.equal((await c('/auth/callback?code=good-code&state=nope')).headers.get('location'), '/?auth=expired');
  assert.equal((await c(`/auth/callback?code=good-code&state=${state}`)).headers.get('location'), '/?auth=expired');
});

test('declined consent goes back with auth=denied', async () => {
  const c = client();
  await c('/auth/login');
  assert.equal((await c('/auth/callback?error=access_denied&state=x')).headers.get('location'), '/?auth=denied');
});

test('bad code goes back with auth=failed', async () => {
  const c = client();
  const login = await c('/auth/login');
  const state = new URL(login.headers.get('location')!).searchParams.get('state');
  assert.equal((await c(`/auth/callback?code=bad&state=${state}`)).headers.get('location'), '/?auth=failed');
});

test('full login: code exchanged, user shown, API called with bearer token', async () => {
  const c = client();
  const cb = await signIn(c);
  assert.equal(cb.headers.get('location'), '/');
  const exchange = hevy.tokenCalls.find((t) => t.grant_type === 'authorization_code' && t.code === 'good-code');
  assert.ok(exchange, 'code was exchanged');

  const st = await (await c('/api/status')).json();
  assert.equal(st.mode, 'oauth');
  assert.equal(st.user.username, 'jane_lifts');

  const ex = await (await c('/api/exercises')).json();
  assert.equal(ex[0].title, 'Push Up');
  assert.equal(hevy.apiAuth.at(-1), 'Bearer a0');
});

test('expiring tokens are refreshed and the rotated refresh token is used next', async () => {
  hevy.expiresIn = 30; // inside the 60s margin, so every call refreshes
  hevy.n = 0;
  const c = client();
  await signIn(c);
  const before = hevy.tokenCalls.length;
  await c('/api/history/T1');
  await c('/api/exercises');
  const refreshes = hevy.tokenCalls.slice(before).filter((t) => t.grant_type === 'refresh_token');
  // Every refresh spends the token the previous one returned, never one twice.
  assert.ok(refreshes.length >= 2);
  assert.deepEqual(refreshes.map((t) => t.refresh_token), refreshes.map((_, i) => `r${i}`));
  assert.equal(hevy.apiAuth.at(-1), `Bearer a${refreshes.length}`);
  // username survives refreshes (refresh responses don't include it)
  assert.equal((await (await c('/api/status')).json()).user.username, 'jane_lifts');
  hevy.expiresIn = 3600;
});

test('failed refresh signs the user out with a reauth error', async () => {
  hevy.expiresIn = 30;
  const c = client();
  await signIn(c);
  hevy.refreshFails = true;
  const r = await c('/api/history/T1');
  assert.equal(r.status, 401);
  assert.equal((await r.json()).reauth, true);
  assert.equal((await (await c('/api/status')).json()).mode, 'signed-out');
  hevy.refreshFails = false;
  hevy.expiresIn = 3600;
});

test('logout ends the session', async () => {
  const c = client();
  await signIn(c);
  assert.equal((await c('/auth/logout', { method: 'POST' })).status, 204);
  assert.equal((await (await c('/api/status')).json()).mode, 'signed-out');
});

// ----- security hardening -----
test('there is no sample data mode', async () => {
  for (const method of ['GET', 'POST']) {
    const r = await client()('/auth/demo', { method, headers: { 'sec-fetch-site': 'same-origin' } });
    assert.equal(r.status, 404, method);
    assert.equal(r.headers.get('set-cookie'), null);
  }
});

test('the app refuses to run without Hevy credentials', () => {
  const cfg = { appUrl: 'http://app.test', clientId: '', clientSecret: '', apiKey: '', apiBase: 'http://x', authBase: 'http://x' };
  assert.throws(() => createApp(cfg, { serveStatic() {} }), /HEVY_CLIENT_ID/);
});

test('sessions created before login expire after 10 minutes; signed-in ones last 30 days', async () => {
  const c = client();
  assert.match((await c('/auth/login')).headers.get('set-cookie')!, /Max-Age=600(;|$)/);
  const cb = await signIn(c);
  assert.match(cb.headers.get('set-cookie')!, /Max-Age=2592000(;|$)/);
});

test('security headers on every response', async () => {
  for (const path of ['/', '/api/status', '/auth/login']) {
    const r = await client()(path);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(r.headers.get('x-frame-options'), 'DENY', path);
    assert.equal(r.headers.get('content-security-policy'), "frame-ancestors 'none'", path);
    assert.equal(r.headers.get('referrer-policy'), 'same-origin', path);
  }
});

test('users without a user_id in the token response never share cached data', async () => {
  const a = client(), b = client();
  await signIn(a, 'noid-1');
  await signIn(b, 'noid-2');
  assert.equal((await (await a('/api/exercises')).json())[0].title, 'Push Up');
  assert.equal((await (await b('/api/exercises')).json())[0].title, 'Squat');
});

test('unexpected errors return a generic message, not internals', async () => {
  const c = client();
  await signIn(c, 'noid-3'); // this user's workouts come back as invalid JSON
  const r = await c('/api/exercises');
  assert.equal(r.status, 500);
  const body = await r.json();
  assert.match(body.error, /Something went wrong/);
  assert.doesNotMatch(body.error, /JSON|token|Unexpected/i);
});

test('a malformed cookie from another app on the same host does not break requests', async () => {
  const c = client();
  await signIn(c);
  const r = await fetch(APP + '/api/status', { headers: { cookie: `other=%E0%A4%A; ${c.cookie()}` } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).mode, 'oauth');
});

test('a Hevy outage during refresh keeps the user signed in', async () => {
  hevy.expiresIn = 30;
  const c = client();
  await signIn(c);
  hevy.refreshDown = true;
  const r = await c('/api/history/T1');
  assert.equal(r.status, 503);
  assert.equal((await r.json()).reauth, false);
  assert.equal((await (await c('/api/status')).json()).mode, 'oauth');
  hevy.refreshDown = false;
  assert.equal((await c('/api/history/T1')).status, 200, 'works again once Hevy is back');
  hevy.expiresIn = 3600;
});

test('cross-site POSTs cannot sign you out', async () => {
  for (const headers of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://evil.example' }] as Record<string, string>[]) {
    const c = client();
    await signIn(c);
    const r = await c('/auth/logout', { method: 'POST', headers });
    assert.equal(r.status, 403, JSON.stringify(headers));
    assert.equal(r.headers.get('set-cookie'), null);
    assert.equal((await (await c('/api/status')).json()).mode, 'oauth');
  }
  // the app's own form still works
  const c = client();
  await signIn(c);
  assert.equal((await c('/auth/logout', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' } })).status, 204);
});

test('errors carry a stable code from server/errors.js', async () => {
  const r = await client()('/api/exercises');
  assert.deepEqual(await r.json(), { code: 'not_signed_in', error: 'Connect your Hevy account first.', reauth: true });
  assert.equal((await (await client()('/api/nope')).json()).code, 'not_found');
});

test('first visit fetches workouts; later visits only ask for changes and apply them', async () => {
  const c = client();
  await signIn(c);
  const token = hevy.apiAuth.length;
  assert.deepEqual(await (await c('/api/history/T1')).json(), [{ date: '2026-12-01T10:00:00Z', reps: 20, weight_kg: null, set_type: 'normal' }]);
  hevy.events = [
    { type: 'updated', workout: { id: 'w2', start_time: '2026-12-08T10:00:00Z', exercises: [{ exercise_template_id: 'T1', title: 'Push Up', sets: [{ type: 'normal', reps: 22, weight_kg: null }] }] } },
    { type: 'deleted', id: 'w1' },
  ];
  const sets = await (await c('/api/history/T1')).json();
  hevy.events = [];
  assert.deepEqual(sets.map((s: { reps: number }) => s.reps), [22]);
  const paths = hevy.calls.slice(token).map((l) => l.split(' ')[2].split('?')[0]);
  assert.deepEqual(paths, ['/v1/workouts', '/v1/workouts/events'], 'one full fetch, then only changes');
});

test('/api/exercises lists the whole library merged with history, and keeps the library for hours', async () => {
  const c = client();
  await signIn(c);
  const before = hevy.calls.length;
  const list = await (await c('/api/exercises')).json();
  assert.deepEqual(list.map((e: { title: string }) => e.title), ['Push Up', 'Bench Press (Barbell)']); // Running: distance, left out
  assert.equal(list[0].lastDone, '2026-12-01T10:00:00Z');
  assert.equal(list[1].metric, 'e1rm');
  await c('/api/exercises');
  const templateCalls = hevy.calls.slice(before).filter((l) => l.includes('/v1/exercise_templates'));
  assert.equal(templateCalls.length, 2, 'both pages fetched once, then cached');
});

test('a 403 on the exercise library keeps the user signed in and falls back to their history', async () => {
  const c = client();
  await signIn(c);
  hevy.templatesForbidden = true;
  const r = await c('/api/exercises');
  hevy.templatesForbidden = false;
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).map((e: { title: string }) => e.title), ['Push Up']);
  assert.equal((await (await c('/api/status')).json()).mode, 'oauth');
});

test('a missing library page is not cached: the list falls back to history and retries next time', async () => {
  const c = client();
  await signIn(c);
  hevy.templatesMissingPage = true;
  const partial = await (await c('/api/exercises')).json();
  hevy.templatesMissingPage = false;
  assert.deepEqual(partial.map((e: { title: string }) => e.title), ['Push Up'], 'history only, not a half library');
  const full = await (await c('/api/exercises')).json();
  assert.deepEqual(full.map((e: { title: string }) => e.title), ['Push Up', 'Bench Press (Barbell)']);
});

test('/api/bodyweight is the latest weight, whichever way the pages are sorted, and is cached', async () => {
  const old = [{ date: '2025-01-01', weight_kg: 80 }], middle = [{ date: '2026-01-01', weight_kg: 75 }];
  const recent = [{ date: '2026-12-20', weight_kg: null }, { date: '2026-12-01', weight_kg: 71.5 }]; // the last entry has no weight
  for (const pages of [[old, middle, recent], [recent, middle, old]]) {
    const c = client();
    await signIn(c);
    hevy.weights = pages;
    const before = hevy.calls.length;
    assert.deepEqual(await (await c('/api/bodyweight')).json(), { kg: 71.5 });
    await c('/api/bodyweight');
    assert.equal(hevy.calls.length - before, 2, 'first and last page, once');
  }
  hevy.weights = [];
});

test('without the body weight permission the answer is null, the user stays signed in, and it is asked again', async () => {
  const c = client();
  await signIn(c);
  hevy.weightsForbidden = true;
  const r = await c('/api/bodyweight');
  hevy.weightsForbidden = false;
  assert.deepEqual([r.status, await r.json()], [200, { kg: null }]);
  assert.equal((await (await c('/api/status')).json()).mode, 'oauth');
  hevy.weights = [[{ date: '2026-12-01', weight_kg: 70 }]];
  assert.deepEqual(await (await c('/api/bodyweight')).json(), { kg: 70 });
  hevy.weights = [];
  assert.equal((await client()('/api/bodyweight')).status, 401);
});
