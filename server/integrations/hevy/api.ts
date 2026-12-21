// Reading from the Hevy API: as a signed-in user (OAuth access token from auth.ts) or with the
// personal API key. Turns Hevy's statuses into our errors and caches responses per user.
import { AppError } from '../../errors.ts';
import type { Session, Tokens } from '../../services/sessions.ts';
import type { HevyAuth } from './auth.ts';
import type { HevyApiConfig } from './types.ts';

const CACHE_MS = 5 * 60 * 1000;

/** Whose data this is: the key owner, a Hevy user, or (if Hevy omitted user_id) just this session. */
export const ownerKey = (session: Session | null) =>
  !session?.tokens ? 'key' : session.tokens.userId ? `u:${session.tokens.userId}` : `s:${session.id}`;

export type HevyApi = ReturnType<typeof createHevyApi>;

export function createHevyApi({ apiBase, apiKey, maxCacheEntries = 2000 }: HevyApiConfig, auth: Pick<HevyAuth, 'accessToken'>) {
  // `${owner}:${path}` -> { at, data }. Insertion order = age; bounded and swept so it can't grow forever.
  const cache = new Map<string, { at: number; data: unknown }>();
  const cacheSet = (key: string, data: unknown) => {
    cache.delete(key);
    const oldest = cache.keys().next().value;
    if (cache.size >= maxCacheEntries && oldest) cache.delete(oldest);
    cache.set(key, { at: Date.now(), data });
  };
  setInterval(() => {
    const cutoff = Date.now() - CACHE_MS;
    for (const [k, v] of cache) if (v.at < cutoff) cache.delete(k);
  }, CACHE_MS).unref();

  /**
   * GET a Hevy API path as this session's user (OAuth) or with the personal key (session = null).
   * Returns null on 404. Cached for 5 minutes unless `cache: false`.
   */
  async function get<T>(path: string, session: Session | null, { cache: useCache = true } = {}): Promise<T | null> {
    const key = `${ownerKey(session)}:${path}`;
    const hit = useCache ? cache.get(key) : undefined;
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data as T;

    const withTokens = session?.tokens ? (session as Session & { tokens: Tokens }) : null;
    const call = async (force: boolean) => {
      // A session stands for one Hevy user. If its login is gone (e.g. dropped by a parallel request),
      // stop: never fall back to the personal key, which belongs to someone else.
      if (session && !session.tokens) throw new AppError('login_expired', { detail: `login gone before ${path.split('?')[0]}` });
      const headers: Record<string, string> = withTokens
        ? { authorization: `Bearer ${await auth.accessToken(withTokens, { force })}` }
        : { 'api-key': apiKey };
      return fetch(apiBase + path, { headers: { ...headers, accept: 'application/json' } });
    };

    let res = await call(false);
    if (res.status === 401 && withTokens) res = await call(true); // token revoked or clock skew: refresh once
    const where = path.split('?')[0];
    if (res.status === 404) return null;
    // 401 after a refresh: the login is gone. 403: the login works but may not read this endpoint
    // (e.g. the OAuth app lacks a permission), so it must not sign the user out.
    if (res.status === 401 || (res.status === 403 && !withTokens)) {
      throw new AppError(withTokens ? 'login_expired' : 'bad_api_key', { detail: `${res.status} on ${where}` });
    }
    if (res.status === 403) throw new AppError('not_permitted', { detail: `403 on ${where}` });
    if (res.status === 429) throw new AppError('rate_limited');
    if (!res.ok) throw new AppError('provider_error', { detail: `${res.status} on ${where}` });
    const data = (await res.json()) as T;
    if (useCache) cacheSet(key, data);
    return data;
  }

  return { get };
}
