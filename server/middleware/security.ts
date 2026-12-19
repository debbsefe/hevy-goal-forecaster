// Runs before every route: sets security headers and refuses requests that must never reach a route.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppError } from '../errors.ts';

const LOOPBACK_NAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Returns a check for each request: it sets the headers, then returns the error to send,
 * or null to let the request through.
 */
export function createSecurity({ keyMode, appHost }: { keyMode: boolean; appHost: string }) {
  return function check(req: IncomingMessage, res: ServerResponse): AppError | null {
    setSecurityHeaders(res);
    // Personal-key mode has no login, so a page that rebinds its own domain to 127.0.0.1 could read
    // the key owner's workouts. Answer only to this app's own host names.
    if (keyMode && !hostAllowed(req.headers.host, appHost)) return new AppError('unknown_host');
    // A form on another site can still POST here, and the browser applies the Set-Cookie in the
    // response even though SameSite=Lax kept our cookie off the request. Refuse those.
    if (req.method === 'POST' && crossSite(req)) return new AppError('cross_site');
    return null;
  };
}

/** The Host header names this app: APP_URL's host, or a loopback name on any port. */
function hostAllowed(host = '', appHost: string) {
  if (host === appHost) return true;
  const name = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0];
  return LOOPBACK_NAMES.has(name);
}

/** True when the browser says the request came from another site (another port counts as another origin). */
function crossSite(req: IncomingMessage) {
  const site = req.headers['sec-fetch-site'];
  if (site) return site !== 'same-origin' && site !== 'none';
  const origin = req.headers.origin; // older browsers: fall back to Origin vs Host
  if (!origin || origin === 'null') return Boolean(origin);
  try { return new URL(origin).host !== req.headers.host; } catch { return true; }
}

function setSecurityHeaders(res: ServerResponse) {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('content-security-policy', "frame-ancestors 'none'");
  res.setHeader('referrer-policy', 'same-origin');
}
