import { useMemo, useState } from 'react';
import { suggestTarget } from '../lib/forecast/index.ts';
import { activeGoalFor, emptyDraft, fromDraft, sameGoal, startGoal, toDraft, type Draft, type SavedGoal } from '../lib/goals.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { useForecast } from '../hooks/useForecast.ts';
import type { Account } from '../hooks/useAccount.ts';
import { Button } from './ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog.tsx';
import GoalForm from './GoalForm.tsx';
import Notice from './Notice.tsx';
import VerdictBox from './VerdictBox.tsx';

/** What the dialog starts from: nothing, a suggestion, or the goal being changed. */
export interface OpenGoal { prefill?: Partial<Draft>; editing?: SavedGoal }

/** Set a goal, see at once whether it's realistic, save it. */
export default function GoalDialog({ open: { prefill, editing }, account, goals, onSave, onClose }: {
  open: OpenGoal;
  account: Account;
  goals: SavedGoal[];
  /** `replaced`: the active goal this one takes the place of, if it's a different one. */
  onSave: (goal: SavedGoal, replaced: SavedGoal | null) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(), ...(editing ? toDraft(editing) : prefill) }));
  const goal = useMemo(() => fromDraft(draft), [draft]);
  const { sets, result, error, loading } = useForecast(draft, goal, account.signOut);

  const suggestion = sets && draft.deadline ? suggestTarget(sets, draft.metric, draft.deadline) : null;
  const active = draft.exerciseId ? activeGoalFor(goals, draft) : null;
  const replaced = active && active.id !== editing?.id ? active : null;

  function save() {
    if (!goal || !result || result.verdict === 'achieved') return;
    const unchanged = [editing, active].find((g) => g && sameGoal(g, goal));
    if (unchanged) return onClose(); // starting it again would lose its progress
    const title = account.exercises?.find((e) => e.id === goal.exerciseId)?.title ?? editing?.title;
    if (title) onSave(startGoal(goal, { title, currentLevel: result.currentRaw, id: editing?.id }), replaced);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // While the exercise list is open it may hang below the dialog rather than be cut off, given enough height.
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md [@media(min-height:700px)]:has-[[role=combobox][aria-expanded=true]]:overflow-visible"
        // Escape closes the exercise list first, then the dialog.
        onEscapeKeyDown={(e) => { if (document.querySelector('[role=combobox][aria-expanded=true]')) e.preventDefault(); }}
        // With an exercise already chosen, don't open its list straight away.
        onOpenAutoFocus={(e) => { if (draft.exerciseId) { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); } }}
      >
        <DialogTitle>{editing ? 'Change goal' : 'New goal'}</DialogTitle>
        <DialogDescription className="sr-only">Pick an exercise, a target and a date to see whether it’s realistic.</DialogDescription>
        <GoalForm exercises={account.exercises} value={draft} onChange={setDraft} onSubmit={save}>
          {suggestion && (
            <p className="text-sm text-muted-foreground">
              You’re at about {fmt(suggestion.current, draft.metric)} now.{' '}
              {String(suggestion.target) !== draft.target && (
                <button type="button" className="font-medium text-foreground underline underline-offset-4" onClick={() => setDraft({ ...draft, target: String(suggestion.target) })}>
                  Try {fmt(suggestion.target, draft.metric)}
                </button>
              )}
            </p>
          )}
          {loading && <p className="text-sm text-muted-foreground">Loading your history…</p>}
          {(error || account.error) && <Notice tone="bad">{error || account.error}</Notice>}
          {result && <VerdictBox result={result} />}
          {result && replaced && (
            <p className="text-sm text-muted-foreground">This replaces your current goal: {fmt(replaced.target, replaced.metric)} by {niceDate(replaced.deadline)}.</p>
          )}
          {editing && <p className="text-sm text-muted-foreground">Your weekly targets start again from today’s level.</p>}
          <Button type="submit" size="lg" disabled={loading || Boolean(error) || result?.verdict === 'achieved'}>{editing ? 'Save changes' : 'Save goal'}</Button>
        </GoalForm>
      </DialogContent>
    </Dialog>
  );
}
