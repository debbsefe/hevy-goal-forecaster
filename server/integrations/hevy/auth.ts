// Hevy OAuth tokens: turn the login code into tokens, and keep each session's access token fresh.
// From https://developers.hevy.com/authentication:
// - access tokens last 1 hour; each refresh token works once and comes back rotated.
import { AppError } from '../../errors.ts';
import type { Session, Tokens } from '../../services/sessions.ts';
import type { HevyAuthConfig, TokenResponse } from './types.ts';

const REFRESH_MARGIN_MS = 60 * 1000;

type GrantedTokens = TokenResponse & { access_token: string };

export type HevyAuth = ReturnType<typeof createHevyAuth>; // also satisfies LoginProvider (services/provider.ts)

export function createHevyAuth({ authBase, clientId, clientSecret }: HevyAuthConfig) {
  async function tokenRequest(params: Record<string, string>): Promise<GrantedTokens> {
    const res = await fetch(`${authBase}/api/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ ...params, client_id: clientId, client_secret: clientSecret }),
    });
    const body: TokenResponse = await res.json().catch(() => ({}));
    if (res.ok && body.access_token) return body as GrantedTokens;
    const detail = `token request ${res.status}${body.error ? `: ${body.error}` : ''}`;
    // Only a rejected grant or client means the login is gone. Outages and rate limits are temporary:
    // keep the tokens so the next request can try again.
    if (res.status === 400 || res.status === 401) throw new AppError('login_expired', { detail });
    throw new AppError('provider_unavailable', { detail });
  }

  const toTokens = (b: GrantedTokens, prev?: Tokens): Tokens => ({
    accessToken: b.access_token,
    refreshToken: b.refresh_token ?? prev?.refreshToken ?? '',
    expiresAt: Date.now() + (b.expires_in ?? 3600) * 1000,
    // username/profile_pic/user_id only come with the first exchange, not with refreshes
    userId: b.user_id ?? prev?.userId,
    username: b.username ?? prev?.username,
    profilePic: b.profile_pic !== undefined ? b.profile_pic : prev?.profilePic ?? null,
  });

  /** Hevy's consent screen for this app. */
  function loginUrl(state: string, redirectUri: string) {
    const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, state });
    return `${authBase}/oauth/authorize?${q}`;
  }

  /** The one-time code from the login callback -> tokens. */
  async function exchangeCode(code: string) {
    return toTokens(await tokenRequest({ grant_type: 'authorization_code', code }));
  }

  /** A valid access token for this session, refreshing it if needed. One refresh at a time per session. */
  async function accessToken(session: Session & { tokens: Tokens }, { force = false } = {}) {
    if (!force && session.tokens.expiresAt - REFRESH_MARGIN_MS > Date.now()) return session.tokens.accessToken;
    if (!session.refreshing) {
      session.refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: session.tokens.refreshToken })
        .then((b) => { session.tokens = toTokens(b, session.tokens); })
        .finally(() => { session.refreshing = null; });
    }
    await session.refreshing;
    return session.tokens.accessToken;
  }

  return { loginUrl, exchangeCode, accessToken };
}
