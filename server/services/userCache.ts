// One value per user, kept in memory: reused while fresh, reloaded (or updated from the previous
// value) when stale. Bounded: users idle for `idleMs` are dropped, and at most `maxUsers` are kept
// (least recently used go first). Only one load runs per user at a time; others wait for it.

export interface UserCacheOptions {
  maxUsers?: number;
  idleMs?: number;
  now?: () => number;
}

export function createUserCache<T>({ maxUsers = 1000, idleMs = 60 * 60 * 1000, now = Date.now }: UserCacheOptions = {}) {
  const entries = new Map<string, { value: T; loadedAt: number; usedAt: number }>(); // least recently used first
  const loading = new Map<string, Promise<T>>();

  setInterval(() => {
    const cutoff = now() - idleMs;
    for (const [k, e] of entries) if (e.usedAt < cutoff) entries.delete(k);
  }, Math.min(idleMs, 5 * 60 * 1000)).unref();

  /**
   * The user's value. If it was loaded less than `maxAgeMs` ago it's returned as is; otherwise
   * `load(previous)` runs and its result replaces it. A failed load keeps the previous value.
   */
  async function get(key: string, maxAgeMs: number, load: (previous: T | undefined) => Promise<T>): Promise<T> {
    let entry = entries.get(key);
    if (!entry || now() - entry.loadedAt >= maxAgeMs) {
      let running = loading.get(key);
      if (!running) {
        running = load(entry?.value).finally(() => loading.delete(key));
        loading.set(key, running);
      }
      const value = await running;
      entry = { value, loadedAt: now(), usedAt: now() };
    }
    entries.delete(key); // re-insert at the back: most recently used
    while (entries.size >= maxUsers) entries.delete(entries.keys().next().value!);
    entries.set(key, { ...entry, usedAt: now() });
    return entry.value;
  }

  return { get, size: () => entries.size };
}
