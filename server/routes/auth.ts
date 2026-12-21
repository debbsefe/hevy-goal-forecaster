// /auth/*: signing in with the workout app (OAuth) and signing out. The steps are in services/login.ts.
import type { AppContext } from '../context.ts';
import { redirect, type Route } from '../http.ts';

export function authRoutes({ oauthEnabled, login }: AppContext): Route[] {
  return [
    {
      method: 'GET', path: '/auth/login',
      handler: (req, res) => redirect(res, oauthEnabled ? login.start(req, res) : '/'),
    },
    {
      // The app sends the browser back here after its consent screen.
      method: 'GET', path: '/auth/callback',
      handler: async (req, res, url) => {
        const p = url.searchParams;
        const result = await login.finish(req, res, { state: p.get('state'), code: p.get('code'), error: p.get('error') });
        redirect(res, result === 'ok' ? '/' : `/?auth=${result}`);
      },
    },
    {
      method: 'POST', path: '/auth/logout',
      handler: (req, res) => {
        login.logout(req, res);
        res.writeHead(204, { 'cache-control': 'no-store' });
        res.end();
      },
    },
  ];
}
