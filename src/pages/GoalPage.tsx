import { useState } from 'react';
import { localDate, WEEK } from '../lib/forecast/index.ts';
import { fromDraft, toDraft, type Draft, type SavedGoal } from '../lib/goals.ts';
import type { Account } from '../hooks/useAccount.ts';
import { useSavedGoals } from '../hooks/useSavedGoals.ts';
import { useForecast } from '../hooks/useForecast.ts';
import GoalForm from '../components/GoalForm.tsx';
import SavedGoals from '../components/SavedGoals.tsx';
import ResultView from '../components/ResultView.tsx';

const emptyDraft = (): Draft => ({ exerciseId: '', metric: 'reps', target: '', deadline: localDate(Date.now() + 8 * WEEK) });

/** Signed in: set a goal, see the forecast, save it to track. */
export default function GoalPage({ account }: { account: Account }) {
  const saved = useSavedGoals(account.owner);
  const fc = useForecast({ exercises: account.exercises, saved, onReauth: account.signOut });
  const [draft, setDraft] = useState(emptyDraft);

  function openSaved(goal: SavedGoal) {
    setDraft(toDraft(goal));
    fc.check(goal);
  }

  const error = fc.error || account.error;

  return (
    <>
      <section className="card">
        <h2>Your goal</h2>
        <GoalForm
          exercises={account.exercises}
          value={draft}
          onChange={setDraft}
          onSubmit={() => fc.check(fromDraft(draft))}
          loading={fc.loading}
        />
        <SavedGoals goals={saved.goals} onOpen={openSaved} onRemove={saved.remove} />
      </section>

      {error && <p className="error">{error}</p>}
      {fc.checked && <ResultView checked={fc.checked} isSaved={fc.isSaved} onSave={fc.save} />}
    </>
  );
}
