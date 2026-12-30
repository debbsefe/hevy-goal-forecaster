// /api/*: who is connected, and their exercises and history. Routes only read the request and send
// the answer; the work is in services/.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { BodyweightAnswer } from '../../shared/api.ts';
import type { AppContext } from '../context.ts';
import { AppError } from '../errors.ts';
import { send, type Route } from '../http.ts';
import type { Session } from '../services/sessions.ts';

export function apiRoutes({ sessions, account, workouts, exercises, bodyweight }: AppContext): Route[] {
  /** Answers with the signed-in user's data (or the key owner's); refuses signed-out visitors. */
  async function data(req: IncomingMessage, res: ServerResponse, load: (s: Session | null) => Promise<unknown>) {
    const s = sessions.get(req);
    const mode = account.modeFor(s);
    if (mode === 'signed-out') throw new AppError('not_signed_in');
    try {
      return send(res, 200, await load(mode === 'oauth' ? s : null));
    } catch (e) {
      if (e instanceof AppError && e.reauth && s) delete s.tokens; // force a fresh login
      throw e;
    }
  }

  return [
    { path: '/api/status', handler: async (req, res) => send(res, 200, await account.status(sessions.get(req))) },
    { path: '/api/exercises', handler: (req, res) => data(req, res, (s) => exercises.exercises(s)) },
    { path: '/api/bodyweight', handler: (req, res) => data(req, res, async (s): Promise<BodyweightAnswer> => ({ kg: await bodyweight.latest(s) })) },
    { path: /^\/api\/history\/([\w-]+)$/, handler: (req, res, _url, [id]) => data(req, res, (s) => workouts.history(s, id)) },
  ];
}
