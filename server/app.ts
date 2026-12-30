// Builds the request handler: creates the services, runs the security middleware, then the first
// matching route from routes/. Anything that isn't /api/* or /auth/* goes to serveStatic (the React app).
// It never listens itself: index.ts does that, and the tests run it on a random port.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AppConfig, AppContext } from './context.ts';
import { AppError } from './errors.ts';
import { matchRoute, sendError } from './http.ts';
import { createSecurity } from './middleware/security.ts';
import { authRoutes } from './routes/auth.ts';
import { apiRoutes } from './routes/api.ts';
import { createSessions } from './services/sessions.ts';
import { createWorkoutStore } from './services/workouts.ts';
import { createBodyweightStore } from './services/bodyweight.ts';
import { createExerciseLibrary } from './services/exercises.ts';
import { createHevyAuth } from './integrations/hevy/auth.ts';
import { createHevyApi } from './integrations/hevy/api.ts';
import { createHevyProvider } from './integrations/hevy/provider.ts';
import { createAccount } from './services/account.ts';
import { createLogin } from './services/login.ts';

export type { AppConfig } from './context.ts';
export type ServeStatic = (url: URL, req: IncomingMessage, res: ServerResponse) => unknown;

export function createApp(cfg: AppConfig, { serveStatic }: { serveStatic: ServeStatic }) {
  const oauthEnabled = Boolean(cfg.clientId && cfg.clientSecret);
  if (!oauthEnabled && !cfg.apiKey) throw new Error('Set HEVY_CLIENT_ID and HEVY_CLIENT_SECRET (or HEVY_API_KEY) in .env.');

  // Services, from the bottom up: Hevy integration -> services -> routes.
  const hevyAuth = createHevyAuth(cfg);
  const provider = createHevyProvider(createHevyApi(cfg, hevyAuth));
  const sessions = createSessions({ secure: cfg.appUrl.startsWith('https://'), maxSessions: cfg.maxSessions });
  const workouts = createWorkoutStore(provider, { freshMs: cfg.syncFreshMs });
  const ctx: AppContext = {
    cfg,
    oauthEnabled,
    sessions,
    login: createLogin({ provider: hevyAuth, sessions, redirectUri: `${cfg.appUrl}/auth/callback` }),
    account: createAccount(provider, { oauthEnabled }),
    workouts,
    bodyweight: createBodyweightStore(provider),
    exercises: createExerciseLibrary(provider, workouts),
  };

  const security = createSecurity({ keyMode: !oauthEnabled && Boolean(cfg.apiKey), appHost: new URL(cfg.appUrl).host });
  const routes = [...authRoutes(ctx), ...apiRoutes(ctx)];

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    const refused = security(req, res);
    if (refused) return sendError(res, refused);
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      for (const route of routes) {
        const params = matchRoute(route, req.method, url.pathname);
        if (params) return await route.handler(req, res, url, params);
      }
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) throw new AppError('not_found');
      return serveStatic(url, req, res);
    } catch (e) {
      return sendError(res, e);
    }
  };
}
