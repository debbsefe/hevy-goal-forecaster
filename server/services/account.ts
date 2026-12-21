// Who the data belongs to, per request:
//   oauth       signed in with the app (needs HEVY_CLIENT_ID + HEVY_CLIENT_SECRET)
//   live        personal API key from .env: one account, only when OAuth isn't configured
//   signed-out  OAuth configured but this visitor hasn't connected yet
import type { Mode, Status, User } from '../../shared/api.ts';
import type { WorkoutProvider } from './provider.ts';
import type { Session } from './sessions.ts';

export type Account = ReturnType<typeof createAccount>;

export function createAccount(provider: Pick<WorkoutProvider, 'keyOwner'>, { oauthEnabled }: { oauthEnabled: boolean }) {
  const modeFor = (s: Session | null): Mode => (s?.tokens ? 'oauth' : oauthEnabled ? 'signed-out' : 'live');

  async function status(s: Session | null): Promise<Status> {
    const mode = modeFor(s);
    let user: User | null = null;
    if (mode === 'oauth' && s?.tokens) user = { username: s.tokens.username ?? '', profilePic: s.tokens.profilePic };
    if (mode === 'live') {
      const username = await provider.keyOwner();
      user = username ? { username, profilePic: null } : null;
    }
    return { mode, user, oauthEnabled };
  }

  return { modeFor, status };
}
