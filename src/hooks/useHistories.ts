import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistorySet } from '../../shared/api.ts';
import { getHistory, ApiError } from '../lib/api.ts';

export interface History { sets: HistorySet[] | null; error: string }

const STALE_MS = 60_000;

/**
 * The logged sets of each exercise, by id; an id is missing until it has loaded. Coming back to the
 * tab after a while loads them again, so a workout just logged shows up.
 */
export function useHistories(exerciseIds: string[], onReauth: (e: Error) => void) {
  const [histories, setHistories] = useState<Record<string, History>>({});
  const askedAt = useRef(new Map<string, number>());
  const ids = [...new Set(exerciseIds)].filter(Boolean).sort().join('\n');

  const load = useCallback((olderThan: number) => {
    for (const id of ids ? ids.split('\n') : []) {
      if ((askedAt.current.get(id) ?? -Infinity) > olderThan) continue;
      askedAt.current.set(id, Date.now());
      getHistory(id).then(
        (sets) => setHistories((h) => ({ ...h, [id]: { sets, error: '' } })),
        (e) => {
          if (e instanceof ApiError && e.reauth) return onReauth(e);
          askedAt.current.delete(id); // try again next time
          const error = e instanceof Error ? e.message : String(e);
          // A failed refresh keeps the sets already shown.
          setHistories((h) => (h[id]?.sets ? h : { ...h, [id]: { sets: null, error } }));
        },
      );
    }
  }, [ids, onReauth]);

  useEffect(() => {
    load(-Infinity); // only what hasn't been asked for yet
    const onVisible = () => { if (document.visibilityState === 'visible') load(Date.now() - STALE_MS); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  return histories;
}
