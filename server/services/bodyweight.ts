// The user's latest body weight in the workout app, for estimates between weights and reps.
import { AppError } from '../errors.ts';
import type { WorkoutProvider } from './provider.ts';
import { ownerKey, type Session } from './sessions.ts';
import { createUserCache } from './userCache.ts';

const MAX_AGE_MS = 60 * 60 * 1000;

export type BodyweightStore = ReturnType<typeof createBodyweightStore>;

export function createBodyweightStore(provider: Pick<WorkoutProvider, 'bodyweights'>, { maxAgeMs = MAX_AGE_MS, maxUsers = 1000 } = {}) {
  const cache = createUserCache<number | null>({ maxUsers, idleMs: maxAgeMs });

  /** The order of the pages isn't documented, so the latest day is looked for on the first and the last one. */
  async function load(session: Session | null): Promise<number | null> {
    const first = await provider.bodyweights(session, 1);
    const last = first.pageCount > 1 ? await provider.bodyweights(session, first.pageCount) : { items: [] };
    return [...first.items, ...last.items].sort((a, b) => b.date.localeCompare(a.date))[0]?.kg ?? null;
  }

  /** Null if there's none, or this login may not read it: the app then asks the user. */
  async function latest(session: Session | null): Promise<number | null> {
    try {
      return await cache.get(ownerKey(session), maxAgeMs, () => load(session));
    } catch (e) {
      if (!(e instanceof AppError && e.code === 'not_permitted')) throw e;
      console.warn(`[${e.code}] ${e.detail}: asking the user for their body weight instead`);
      return null;
    }
  }

  return { latest };
}
