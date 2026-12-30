import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { STORAGE_ERROR } from '../../../lib/copy.ts';
import { links } from '../../../lib/routes.ts';
import type { Draft, SavedGoal } from '../model/goals.ts';
import type { ChangeGoal } from '../model/progress.ts';
import type { OpenGoal } from './useGoalDialog.ts';
import type { SavedGoals } from './useSavedGoals.ts';

/** What a page can ask for. Each opens a dialog first. */
export interface GoalActions {
  newGoal: (prefill?: Partial<Draft>) => void;
  editGoal: (goal: SavedGoal) => void;
  changeGoal: (change: ChangeGoal) => void;
  chooseCover: (goal: SavedGoal) => void;
  removeGoal: (goal: SavedGoal) => void;
}

/** What can be done to goals: which dialog is open for it, then saving, removing or undoing. */
export function useGoalActions({ goals, put, update, restore, remove }: SavedGoals) {
  const [dialog, setDialog] = useState<OpenGoal | null>(null);
  const [removing, setRemoving] = useState<SavedGoal | null>(null);
  const [coverFor, setCoverFor] = useState<SavedGoal | null>(null);
  const [change, setChange] = useState<ChangeGoal | null>(null);

  const actions: GoalActions = useMemo(() => ({
    newGoal: (prefill) => setDialog({ prefill }),
    editGoal: (editing) => setDialog({ editing }),
    changeGoal: setChange,
    chooseCover: setCoverFor,
    removeGoal: setRemoving,
  }), []);

  /** Puts goals back, in place of the one that was `added`. */
  function undo(back: SavedGoal[], added?: SavedGoal) {
    try {
      if (!restore(back, added?.id)) toast('Not undone: you have a newer goal for that exercise.');
      else if (added) window.location.hash = links.goals;
    } catch {
      toast(STORAGE_ERROR);
    }
  }

  function removeGoal() {
    const goal = removing;
    if (!goal) return;
    remove(goal.id);
    setRemoving(null);
    window.location.hash = links.goals;
    toast(`${goal.title} goal removed`, { action: { label: 'Undo', onClick: () => undo([goal]) } });
  }

  function setCover(cover: string) {
    if (!coverFor) return;
    try {
      update(coverFor.id, (stored) => ({ ...stored, cover }));
      setCoverFor(null);
    } catch {
      toast('No room left in this browser for that photo. Pick one of ours, or remove an old goal first.');
    }
  }

  function saveGoal(goal: SavedGoal, replaced: SavedGoal | null) {
    const before = goals.find((g) => g.id === goal.id);
    const cover = before?.cover ?? replaced?.cover; // changing a goal starts it again, but keeps its picture
    try {
      put(cover ? { ...goal, cover } : goal, replaced?.id);
    } catch {
      toast(STORAGE_ERROR); // the dialog stays open, to try again
      return;
    }
    setDialog(null);
    setChange(null);
    window.location.hash = links.goal(goal);
    if (before || replaced) {
      const back = [before, replaced].filter((g) => g != null);
      toast(before ? 'Goal changed' : 'Goal replaced', { action: { label: 'Undo', onClick: () => undo(back, before ? undefined : goal) } });
    } else toast('Goal saved');
  }

  return {
    actions, saveGoal, removeGoal, setCover,
    open: { goal: dialog, change, cover: coverFor, remove: removing },
    close: {
      goal: () => setDialog(null),
      change: () => setChange(null),
      cover: () => setCoverFor(null),
      remove: () => setRemoving(null),
    },
  };
}
