import { useMemo, useState } from 'react';
import { suggestTarget } from '../../forecast/index.ts';
import type { Account } from '../../account/hooks/useAccount.ts';
import { activeGoalFor, emptyDraft, fromDraft, goalKey, isUnchanged, readBest, startGoal, toDraft, type Draft, type SavedGoal } from '../model/goals.ts';
import { useBodyweight } from './useBodyweight.ts';
import { useForecast } from './useForecast.ts';

/** What the dialog starts from: nothing, a suggestion, or the goal being changed. */
export interface OpenGoal { prefill?: Partial<Draft>; editing?: SavedGoal }

export interface GoalDialogOptions {
  open: OpenGoal;
  account: Account;
  goals: SavedGoal[];
  /** `replaced`: the active goal this one takes the place of, if it's a different one. */
  onSave: (goal: SavedGoal, replaced: SavedGoal | null) => void;
  onClose: () => void;
}

/** A goal being set or changed: what's typed so far, its forecast, and saving it. */
export function useGoalDialog({ open: { prefill, editing }, account, goals, onSave, onClose }: GoalDialogOptions) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(), ...(editing ? toDraft(editing) : prefill) }));
  const goal = useMemo(() => fromDraft(draft), [draft]);
  const bodyweight = useBodyweight(account.owner);
  const active = draft.exerciseId ? activeGoalFor(goals, draft) : null;
  const saved = [editing, active].find((g) => g && goalKey(g) === goalKey(draft));
  // What's typed, or else what the saved goal was set on.
  const best = draft.best ?? (saved?.estimate?.typed ? String(saved.estimate.level) : '');
  const forecast = useForecast(draft, goal, {
    exercises: account.exercises, bodyweightKg: bodyweight.kg, level: readBest(best, draft.metric), savedEstimate: saved?.estimate, onReauth: account.signOut,
  });
  const { sets, estimate, usesBodyweight, result } = forecast;

  const suggestion = sets && draft.deadline ? suggestTarget(sets, draft.metric, draft.deadline, { estimate: estimate ?? undefined }) : null;
  const replaced = active && active.id !== editing?.id ? active : null;

  function save() {
    if (!goal || !result || result.verdict === 'achieved') return;
    if (usesBodyweight) bodyweight.remember();
    // As it's saved now: its first logged set may have come in while this was open.
    const existing = editing ? goals.find((g) => g.id === editing.id) : active;
    if (existing && isUnchanged(existing, goal, result.estimate)) return onClose(); // starting it again would lose its progress
    const title = account.exercises?.find((e) => e.id === goal.exerciseId)?.title ?? editing?.title;
    if (!title) return;
    onSave(startGoal(goal, { title, currentLevel: result.currentRaw, estimate: result.estimate, id: editing?.id }), replaced);
  }

  return { draft, setDraft, best, bodyweight, suggestion, replaced, save, forecast };
}
