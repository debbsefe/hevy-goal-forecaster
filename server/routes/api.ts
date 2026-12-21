// /api/*: who is connected, and their exercises and history.
//
// Who the data belongs to, per request:
//   oauth       signed in with Hevy (needs HEVY_CLIENT_ID + HEVY_CLIENT_SECRET)
//   live        personal API key from .env: one account, only when OAuth isn't configured
//   signed-out  OAuth configured but this visitor hasn't connected yet
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Mode, Status, User } from '../../shared/api.ts';
import type { AppContext } from '../context.ts';
import { AppError } from '../errors.ts';
import { send, type Route } from '../http.ts';
import type { Session } from '../services/sessions.ts';

export function apiRoutes({ oauthEnabled, sessions, hevy, workouts, exercises }: AppContext): Route[] {
  const modeFor = (s: Session | null): Mode => {
    if (s?.tokens) return 'oauth';
    return oauthEnabled ? 'signed-out' : 'live';
  };

  async function status(req: IncomingMessage, res: ServerResponse) {
    const s = sessions.get(req);
    const mode = modeFor(s);
    let user: User | null = null;
    if (mode === 'oauth' && s?.tokens) user = { username: s.tokens.username ?? '', profilePic: s.tokens.profilePic };
    if (mode === 'live') {
      const info = (await hevy.get<{ data?: { username: string } }>('/v1/user/info', null))?.data;
      user = info ? { username: info.username, profilePic: null } : null;
    }
    const body: Status = { mode, user, oauthEnabled };
    send(res, 200, body);
  }

  /** Answers with the signed-in user's data (or the key owner's); refuses signed-out visitors. */
  async function data(req: IncomingMessage, res: ServerResponse, fetchLive: (s: Session | null) => Promise<unknown>) {
    const s = sessions.get(req);
    const mode = modeFor(s);
    if (mode === 'signed-out') throw new AppError('not_signed_in');
    try {
      return send(res, 200, await fetchLive(mode === 'oauth' ? s : null));
    } catch (e) {
      if (e instanceof AppError && e.reauth && s) delete s.tokens; // force a fresh login
      throw e;
    }
  }

  return [
    { path: '/api/status', handler: status },
    { path: '/api/exercises', handler: (req, res) => data(req, res, (s) => exercises.exercises(s)) },
    { path: /^\/api\/history\/([\w-]+)$/, handler: (req, res, _url, [id]) => data(req, res, (s) => workouts.history(s, id)) },
  ];
}
