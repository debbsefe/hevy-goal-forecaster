// Small HTTP helpers shared by the routes and the router: the Route shape and how responses are sent.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppError } from './errors.ts';

/**
 * One endpoint. `path` is an exact path, or a RegExp whose capture groups become `params`.
 * No `method` means any method.
 */
export interface Route {
  method?: 'GET' | 'POST';
  path: string | RegExp;
  handler: (req: IncomingMessage, res: ServerResponse, url: URL, params: string[]) => unknown;
}

/** The params if this route matches, otherwise null. */
export function matchRoute(route: Route, method: string | undefined, pathname: string): string[] | null {
  if (route.method && route.method !== method) return null;
  if (typeof route.path === 'string') return route.path === pathname ? [] : null;
  const m = pathname.match(route.path);
  return m ? m.slice(1) : null;
}

export function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Known errors go out as { code, error, reauth }; anything else becomes 'internal'. Details only reach the log. */
export function sendError(res: ServerResponse, e: unknown) {
  const err = e instanceof AppError ? e : new AppError('internal');
  if (!(e instanceof AppError)) console.error(e);
  else if (err.detail) console.error(`[${err.code}] ${err.detail}`);
  send(res, err.status, err.toJSON());
}

export function redirect(res: ServerResponse, location: string) {
  res.writeHead(302, { location, 'cache-control': 'no-store' });
  res.end();
}
