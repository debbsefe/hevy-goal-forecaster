// Signing in with the workout app (OAuth) and signing out:
//   start   new single-use state on the visitor's session -> the app's consent screen
//   finish  check the state came back unchanged and in time, swap the code for tokens,
//           and start a fresh signed-in session (new id, so a pre-login id can't be reused)
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LoginProvider } from './provider.ts';
import { randomId, TTL, type Sessions } from './sessions.ts';

const STATE_TTL_MS = 10 * 60 * 1000;

/** How a sign-in ended. Anything but 'ok' is shown on the connect screen (see Connect.tsx). */
export type LoginResult = 'ok' | 'denied' | 'expired' | 'failed';

export type Login = ReturnType<typeof createLogin>;

export function createLogin({ provider, sessions, redirectUri }: {
  provider: LoginProvider;
  sessions: Sessions;
  redirectUri: string;
}) {
  /** The URL to send the browser to. */
  function start(req: IncomingMessage, res: ServerResponse): string {
    const s = sessions.get(req) ?? sessions.create(res, {}, TTL.login);
    s.oauthState = randomId();
    s.oauthStateAt = Date.now();
    return provider.loginUrl(s.oauthState, redirectUri);
  }

  async function finish(req: IncomingMessage, res: ServerResponse,
    { state, code, error }: { state: string | null; code: string | null; error: string | null }): Promise<LoginResult> {
    const s = sessions.get(req);
    const expected = s?.oauthState;
    const fresh = Boolean(s) && Date.now() - (s?.oauthStateAt ?? 0) < STATE_TTL_MS;
    if (s) delete s.oauthState; // a state works once

    if (error) return 'denied';
    if (!expected || !fresh || state !== expected) return 'expired';
    if (!code) return 'failed';
    try {
      const tokens = await provider.exchangeCode(code);
      sessions.destroy(res, s);
      sessions.create(res, { tokens }, TTL.user);
      return 'ok';
    } catch (e) {
      console.error(e);
      return 'failed';
    }
  }

  function logout(req: IncomingMessage, res: ServerResponse) {
    sessions.destroy(res, sessions.get(req));
  }

  return { start, finish, logout };
}
