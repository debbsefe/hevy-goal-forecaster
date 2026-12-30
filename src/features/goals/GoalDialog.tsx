import { useMemo, useState } from 'react';
import { suggestTarget } from '../forecast/index.ts';
import { activeGoalFor, emptyDraft, fromDraft, goalKey, isUnchanged, startGoal, toDraft, type Draft, type SavedGoal } from './goals.ts';
import { ESTIMATE_REASONS, estimateText } from '../../lib/copy.ts';
import { fmt, niceDate } from '../../lib/format.ts';
import { useBodyweight } from './useBodyweight.ts';
import { useForecast } from './useForecast.ts';
import { PROVIDER } from '../../../shared/provider.ts';
import type { Account } from '../account/useAccount.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog.tsx';
import GoalForm from './GoalForm.tsx';
import Notice from '../../components/Notice.tsx';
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
  const bodyweight = useBodyweight(account.owner);
  const active = draft.exerciseId ? activeGoalFor(goals, draft) : null;
  const saved = [editing, active].find((g) => g && goalKey(g) === goalKey(draft));
  const { sets, problem, estimate, usesBodyweight, needsBodyweight, result, error, loading } = useForecast(draft, goal, {
    exercises: account.exercises, bodyweightKg: bodyweight.kg, savedEstimate: saved?.estimate, onReauth: account.signOut,
  });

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
          {usesBodyweight && bodyweight.synced === null && (
            <label className="grid gap-2 text-sm font-medium">
              Your body weight (kg)
              <Input type="number" inputMode="decimal" min={bodyweight.min} max={bodyweight.max} step="any" required={needsBodyweight}
                value={bodyweight.text} onChange={(e) => bodyweight.setText(e.target.value)} />
              <span className="font-normal text-muted-foreground">
                {needsBodyweight && problem ? `${ESTIMATE_REASONS[problem]} Your weight lets us estimate it from a related one. ` : ''}It stays in this browser.
              </span>
            </label>
          )}
          {suggestion && (
            <p className="text-sm text-muted-foreground">
              {estimate ? <>{problem && problem !== 'no-history' && `${ESTIMATE_REASONS[problem]} `}{estimateText(estimate, draft.metric)}{usesBodyweight && bodyweight.synced !== null && ` Uses your body weight in ${PROVIDER}, ${bodyweight.synced} kg.`}</> : <>You’re at about {fmt(suggestion.current, draft.metric)} now.</>}{' '}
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
