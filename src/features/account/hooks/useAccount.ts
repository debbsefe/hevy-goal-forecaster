import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { ExerciseSummary, Status } from '../../../../shared/api.ts';
import { getStatus, getExercises, logout, ApiError } from '../../../lib/api.ts';

export type Account = ReturnType<typeof useAccount>;

/**
 * Who is signed in, and the exercises from their Hevy history.
 * `signOut(err)` drops back to the connect screen, e.g. when Hevy stops accepting the login.
 */
export function useAccount() {
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false); // status itself couldn't be loaded
  const [exercises, setExercises] = useState<ExerciseSummary[] | null>(null); // null while loading
  const [error, setError] = useState('');

  const signOut = useCallback((err?: Error) => {
    setStatus((s) => ({ oauthEnabled: true, ...s, mode: 'signed-out', user: null }));
    setError(err?.message ?? '');
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const st = await getStatus();
        setStatus(st);
        if (st.mode !== 'signed-out') setExercises(await getExercises());
      } catch (e) {
        if (e instanceof ApiError && e.reauth) return signOut(e);
        setFailed(true);
        setExercises([]);
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [signOut]);

  const signedIn = status?.mode === 'oauth' || status?.mode === 'live';
  // Saved goals are kept per account in this browser.
  const owner = signedIn ? status.user?.username ?? status.mode : 'signed-out';

  return { status, failed, signedOut: status?.mode === 'signed-out', exercises, owner, error, signOut };
}

/** Ends the session on the server, then starts over at the connect screen. */
export async function logOut() {
  try {
    await logout();
    window.location.assign('/');
  } catch {
    toast('Couldn’t log out. Try again.');
  }
}
