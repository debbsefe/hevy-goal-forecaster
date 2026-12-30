import { toast } from 'sonner';
import { STORAGE_ERROR } from '../../../lib/copy.ts';
import { readSavedGoals } from '../model/goals.ts';
import type { SavedGoals } from './useSavedGoals.ts';

/** Goals to a file and back, to use them on another device. */
export function useGoalFile(saved: SavedGoals) {
  function exportGoals() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(saved.goals, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'goals.json' }).click();
    URL.revokeObjectURL(url);
  }

  async function importGoals(f: File) {
    let data: unknown;
    try { data = JSON.parse(await f.text()); } catch { /* not JSON: nothing readable below */ }
    try {
      const count = saved.importGoals(readSavedGoals(data));
      toast(count ? `${count} ${count === 1 ? 'goal' : 'goals'} imported` : 'No new goals in that file');
    } catch {
      toast(STORAGE_ERROR);
    }
  }

  return { exportGoals, importGoals };
}
