// Goal forecaster for Hevy: Node server. Keeps API keys and OAuth tokens off the browser.
// Dev:  npm run dev    -> API + React app with hot reload (Vite middleware). Runs TypeScript directly via tsx.
// Prod: npm run build && npm start -> API + built files from dist/
import { createServer } from 'node:http';
import { setDefaultAutoSelectFamily } from 'node:net';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, type AppConfig } from './app.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';

// Node 20's connection racing ("happy eyeballs") gives each address only 250 ms, so on a slower network
// fetch() to api.hevyapp.com fails with ERR_SOCKET_CONNECTION_TIMEOUT. Connect normally instead.
setDefaultAutoSelectFamily(false);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROD = process.env.NODE_ENV === 'production';
loadDotEnv(join(ROOT, '.env'));

const PORT = Number(process.env.PORT || 3000);
// Only this machine by default. Set HOST=0.0.0.0 deliberately when hosting (e.g. in a container).
const HOST = process.env.HOST || '127.0.0.1';
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
const cfg: AppConfig = {
  appUrl: (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/$/, ''),
  clientId: process.env.HEVY_CLIENT_ID || '',
  clientSecret: process.env.HEVY_CLIENT_SECRET || '',
  apiKey: process.env.HEVY_API_KEY || '',
  apiBase: process.env.HEVY_API_BASE || 'https://api.hevyapp.com',
  authBase: process.env.HEVY_AUTH_BASE || 'https://hevy.com',
};

// ---------- static files ----------
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const sendText = (res: ServerResponse, status: number, body: string | Buffer, type = 'text/plain') => { res.writeHead(status, { 'content-type': type }); res.end(body); };

// In dev, Vite serves the React app (with hot reload) as middleware on the same port.
const vite = PROD ? null : await (await import('vite')).createServer({
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'spa',
});

async function serveStatic(url: URL, req: IncomingMessage, res: ServerResponse) {
  if (vite) return vite.middlewares(req, res, () => sendText(res, 404, 'Not found'));
  const rel = url.pathname.slice(1);
  if (rel.includes('..')) return sendText(res, 400, 'Bad path');
  let file = join(ROOT, 'dist', rel);
  if (!rel || !isFile(file)) file = join(ROOT, 'dist', 'index.html'); // SPA fallback (also for folders like /assets)
  if (!existsSync(file)) return sendText(res, 500, 'Run "npm run build" first.');
  return sendText(res, 200, await readFile(file), TYPES[extname(file)] || 'application/octet-stream');
}

const oauth = Boolean(cfg.clientId && cfg.clientSecret);
if (!oauth && !cfg.apiKey) {
  console.error('Not configured: copy .env.example to .env and set HEVY_CLIENT_ID + HEVY_CLIENT_SECRET (Hevy login), or HEVY_API_KEY (just you). See README.');
  process.exit(1);
}
if (!oauth && cfg.apiKey && !LOOPBACK) {
  // Personal-key mode has no login: anyone who can reach the server reads the key owner's workouts.
  console.error(`Refusing to start: HEVY_API_KEY mode has no login, so it must not listen on ${HOST}. Use OAuth to host it, or HOST=127.0.0.1.`);
  process.exit(1);
}
if (!PROD && !LOOPBACK) console.warn(`Warning: the Vite dev server is reachable on ${HOST}. Use it only on a network you trust.`);

createServer(createApp(cfg, { serveStatic })).listen(PORT, HOST, () => {
  const auth = oauth ? 'Hevy login (OAuth)' : 'personal API key';
  console.log(`Goal forecaster on ${cfg.appUrl} (${PROD ? 'production' : 'dev'}; ${auth}; listening on ${HOST}:${PORT})`);
  if (oauth) console.log(`OAuth redirect URI to register: ${cfg.appUrl}/auth/callback`);
});

function isFile(path: string) {
  try { return statSync(path).isFile(); } catch { return false; }
}

// KEY=value, KEY="value" or KEY='value'. Unquoted values may end with a " # comment".
function loadDotEnv(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || m[1] in process.env) continue;
    const quoted = m[2].match(/^(['"])(.*)\1(\s+#.*)?$/);
    process.env[m[1]] = quoted ? quoted[2] : m[2].replace(/\s+#.*$/, '');
  }
}
