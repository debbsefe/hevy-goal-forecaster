// /auth/*: signing in with Hevy (OAuth) and signing out.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AppContext } from '../context.ts';
import { redirect, type Route } from '../http.ts';
import { randomId, TTL } from '../services/sessions.ts';

const STATE_TTL_MS = 10 * 60 * 1000;

export function authRoutes({ cfg, oauthEnabled, sessions, hevyAuth }: AppContext): Route[] {
  const redirectUri = `${cfg.appUrl}/auth/callback`;

  /** Send the browser to Hevy's consent screen with a fresh single-use state. */
  function login(req: IncomingMessage, res: ServerResponse) {
    if (!oauthEnabled) return redirect(res, '/');
    const s = sessions.get(req) ?? sessions.create(res, {}, TTL.login);
    s.oauthState = randomId();
    s.oauthStateAt = Date.now();
    const q = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirectUri, state: s.oauthState });
    redirect(res, `${cfg.authBase}/oauth/authorize?${q}`);
  }

  /** Hevy sends the browser back here: check the state, swap the code for tokens, start a signed-in session. */
  async function callback(req: IncomingMessage, res: ServerResponse, url: URL) {
    const s = sessions.get(req);
    const state = url.searchParams.get('state');
    const expected = s?.oauthState;
    const fresh = s && Date.now() - (s.oauthStateAt ?? 0) < STATE_TTL_MS;
    if (s) delete s.oauthState; // a state works once

    if (url.searchParams.get('error')) return redirect(res, '/?auth=denied');
    if (!expected || !fresh || state !== expected) return redirect(res, '/?auth=expired');
    const code = url.searchParams.get('code');
    if (!code) return redirect(res, '/?auth=failed');

    try {
      const tokens = await hevyAuth.exchangeCode(code);
      sessions.destroy(res, s);       // new session id after login
      sessions.create(res, { tokens }, TTL.user);
      return redirect(res, '/');
    } catch (e) {
      console.error(e);
      return redirect(res, '/?auth=failed');
    }
  }

  function logout(req: IncomingMessage, res: ServerResponse) {
    sessions.destroy(res, sessions.get(req));
    res.writeHead(204, { 'cache-control': 'no-store' });
    res.end();
  }

  return [
    { method: 'GET', path: '/auth/login', handler: login },
    { method: 'GET', path: '/auth/callback', handler: callback },
    { method: 'POST', path: '/auth/logout', handler: logout },
  ];
}
