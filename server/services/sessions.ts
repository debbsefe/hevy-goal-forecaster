// Server-side sessions: the browser only holds a random id in an HttpOnly cookie.
// Tokens never reach the browser. In-memory: a restart signs everyone out (fine for now).
//
// Memory stays bounded: sessions anyone can create without logging in (starting a login)
// expire quickly, expired sessions are swept regularly, and the store has a cap.
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userId?: string;
  username?: string;
  profilePic: string | null;
}

export interface Session {
  id: string;
  expires: number;
  tokens?: Tokens;
  /** The refresh in progress, so one session never spends its single-use refresh token twice. */
  refreshing?: Promise<void> | null;
  oauthState?: string;
  oauthStateAt?: number;
}

// Cookies on localhost are shared across ports, so use a name other dev apps won't also use.
const COOKIE = 'hevy_forecaster_sid';
export const TTL = {
  login: 10 * 60 * 1000,             // between "Connect with Hevy" and the callback
  user: 30 * 24 * 3600 * 1000,       // signed in with Hevy
};
const SWEEP_MS = 5 * 60 * 1000;

/** Whose data this is: the key owner, a signed-in user, or (if the app omitted user_id) just this session. */
export const ownerKey = (session: Session | null) =>
  !session?.tokens ? 'key' : session.tokens.userId ? `u:${session.tokens.userId}` : `s:${session.id}`;

export const randomId = () => randomBytes(24).toString('base64url');

// Only our own cookie matters, and its value is base64url, so nothing is decoded: a malformed
// cookie set by some other app on the same host can't make this throw.
function readCookie(header = '', name: string): string | undefined {
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

export type Sessions = ReturnType<typeof createSessions>;

export function createSessions({ secure = false, maxSessions = 10_000 }: { secure?: boolean; maxSessions?: number } = {}) {
  const store = new Map<string, Session>(); // insertion order = age, oldest first
  const attrs = `Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

  function sweep() {
    const now = Date.now();
    for (const [id, s] of store) if (s.expires < now) store.delete(id);
  }
  setInterval(sweep, SWEEP_MS).unref();

  function makeRoom() {
    if (store.size < maxSessions) return;
    sweep();
    if (store.size < maxSessions) return;
    // Still full: drop the oldest session that isn't signed in; signed-in users go last.
    for (const [id, s] of store) {
      if (!s.tokens) { store.delete(id); return; }
    }
    const oldest = store.keys().next().value;
    if (oldest) store.delete(oldest);
  }

  function get(req: IncomingMessage): Session | null {
    const id = readCookie(req.headers.cookie, COOKIE);
    const s = id && store.get(id);
    if (!s) return null;
    if (s.expires < Date.now()) { store.delete(id); return null; }
    return s;
  }

  function create(res: ServerResponse, data: Partial<Session> = {}, ttlMs = TTL.login): Session {
    makeRoom();
    const s: Session = { ...data, id: randomId(), expires: Date.now() + ttlMs };
    store.set(s.id, s);
    res.setHeader('set-cookie', `${COOKIE}=${s.id}; ${attrs}; Max-Age=${Math.floor(ttlMs / 1000)}`);
    return s;
  }

  function destroy(res: ServerResponse, s: Session | null) {
    if (s) store.delete(s.id);
    res.setHeader('set-cookie', `${COOKIE}=; ${attrs}; Max-Age=0`);
  }

  return { get, create, destroy, size: () => store.size };
}
