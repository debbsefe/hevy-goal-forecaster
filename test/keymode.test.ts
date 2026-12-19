// Personal-key mode has no login, so it must only answer to this app's own host names (DNS rebinding).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createApp } from '../server/app.ts';

const hevySrv = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify((req.url ?? '').startsWith('/v1/user/info') ? { data: { username: 'me' } } : { page: 1, page_count: 1, workouts: [] }));
});
await new Promise<void>((r) => hevySrv.listen(0, '127.0.0.1', r));
hevySrv.unref();
const portOf = (srv: typeof hevySrv) => (srv.address() as { port: number }).port;
const hevyBase = `http://127.0.0.1:${portOf(hevySrv)}`;

const cfg = { appUrl: 'http://localhost:3000', clientId: '', clientSecret: '', apiKey: 'k', apiBase: hevyBase, authBase: hevyBase };
const appSrv = createServer(createApp(cfg, { serveStatic: (u, q, res) => { res.writeHead(200); res.end('page'); } }));
await new Promise<void>((r) => appSrv.listen(0, '127.0.0.1', r));
appSrv.unref();
const port = portOf(appSrv);

after(() => { for (const s of [appSrv, hevySrv]) { s.closeAllConnections(); s.close(); } });

// fetch() won't let us set Host, so use http.request.
const get = (path: string, host: string) => new Promise<number | undefined>((resolve, reject) => {
  request({ host: '127.0.0.1', port, path, headers: { host } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject).end();
});

test('answers on loopback names and APP_URL host', async () => {
  for (const host of [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`, 'localhost:3000']) {
    assert.equal(await get('/api/exercises', host), 200, host);
  }
});

test('refuses any other Host, so a rebound domain cannot read the workouts', async () => {
  for (const host of [`evil.example:${port}`, 'evil.example', 'localhost.evil.example']) {
    assert.equal(await get('/api/exercises', host), 421, host);
    assert.equal(await get('/', host), 421, host);
  }
});
