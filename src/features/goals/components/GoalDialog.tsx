import { BEST_HINTS, ESTIMATE_REASONS, estimateText } from '../../../lib/copy.ts';
import { METRICS } from '../../forecast/index.ts';
import { fmt, niceDate } from '../../../lib/format.ts';
import { MAX_BEST } from '../model/goals.ts';
import { useGoalDialog, type GoalDialogOptions } from '../hooks/useGoalDialog.ts';
import { PROVIDER } from '../../../../shared/provider.ts';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog.tsx';
import GoalForm from './GoalForm.tsx';
import Notice from '../../../components/Notice.tsx';
import VerdictBox from './VerdictBox.tsx';

/** Set a goal, see at once whether it's realistic, save it. */
export default function GoalDialog({ open: { prefill, editing }, account, goals, onSave, onClose }: GoalDialogOptions) {
  const { draft, setDraft, best, bodyweight, suggestion, replaced, save, forecast } = useGoalDialog({ open: { prefill, editing }, account, goals, onSave, onClose });
  const { problem, estimate, usesBodyweight, needsBodyweight, asksLevel, result, error, loading } = forecast;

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
          {asksLevel && (
            <label className="grid gap-2 text-sm font-medium">
              Your best right now ({METRICS[draft.metric].unit})
              <Input type="number" inputMode="decimal" min={draft.metric === 'reps' ? 0 : 1} max={MAX_BEST} step={draft.metric === 'reps' ? 1 : 'any'} required
                value={best} onChange={(e) => setDraft({ ...draft, best: e.target.value })} />
              <span className="font-normal text-muted-foreground">{problem && `${ESTIMATE_REASONS[problem]} `}{BEST_HINTS[draft.metric]}</span>
            </label>
          )}
          {suggestion && (
            <p className="text-sm text-muted-foreground">
              {estimate ? <>{problem && problem !== 'no-history' && !asksLevel && `${ESTIMATE_REASONS[problem]} `}{estimateText(estimate, draft.metric)}{usesBodyweight && bodyweight.synced !== null && ` Uses your body weight in ${PROVIDER}, ${bodyweight.synced} kg.`}</> : <>You’re at about {fmt(suggestion.current, draft.metric)} now.</>}{' '}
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
