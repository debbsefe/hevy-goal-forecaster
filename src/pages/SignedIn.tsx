import { useMemo, useState } from 'react';
import { toast, Toaster } from 'sonner';
import type { Account } from '../features/account/useAccount.ts';
import { useGoalProgress } from '../features/goals/useGoalProgress.ts';
import { useRoute } from '../hooks/useRoute.ts';
import { useSavedGoals } from '../features/goals/useSavedGoals.ts';
import { STORAGE_ERROR } from '../lib/copy.ts';
import type { SavedGoal } from '../features/goals/goals.ts';
import { links } from '../lib/routes.ts';
import AppShell from '../components/AppShell.tsx';
import ChangeGoalDialog, { type ChangeGoal } from '../features/goals/ChangeGoalDialog.tsx';
import CoverDialog from '../features/covers/CoverDialog.tsx';
import GoalDialog, { type OpenGoal } from '../features/goals/GoalDialog.tsx';
import RemoveGoalDialog from '../features/goals/RemoveGoalDialog.tsx';
import Notice from '../components/Notice.tsx';
import GoalPage from './GoalPage.tsx';
import GoalsPage from './GoalsPage.tsx';
import HomePage from './HomePage.tsx';
import SettingsPage from './SettingsPage.tsx';
import type { GoalActions } from './props.ts';

/** Everything behind the login: the goals and their progress, the page for the address, and the dialogs over it. */
export default function SignedIn({ account }: { account: Account }) {
  const route = useRoute();
  const saved = useSavedGoals(account.owner);
  const { goals, put, update, restore, remove } = saved;
  const progress = useGoalProgress(saved, account.signOut);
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

  function removeGoal(goal: SavedGoal) {
    remove(goal.id);
    setRemoving(null);
    window.location.hash = links.goals;
    toast(`${goal.title} goal removed`, { action: { label: 'Undo', onClick: () => undo([goal]) } });
  }

  function setCover(goal: SavedGoal, cover: string) {
    try {
      update(goal.id, (stored) => ({ ...stored, cover }));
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

  const props = { account, progress, actions };
  return (
    <AppShell route={route} user={account.status?.user ?? null} onNewGoal={() => actions.newGoal()}>
      {account.error && <Notice tone="bad">{account.error}</Notice>}
      {route.page === 'home' && <HomePage {...props} />}
      {route.page === 'goals' && <GoalsPage {...props} />}
      {route.page === 'goal' && <GoalPage {...props} id={route.id} />}
      {route.page === 'settings' && <SettingsPage account={account} saved={saved} />}
      {dialog && <GoalDialog open={dialog} account={account} goals={goals} onSave={saveGoal} onClose={() => setDialog(null)} />}
      {change && <ChangeGoalDialog change={change} onConfirm={(goal) => saveGoal(goal, null)} onClose={() => setChange(null)} />}
      {coverFor && <CoverDialog goal={coverFor} onPick={(cover) => setCover(coverFor, cover)} onClose={() => setCoverFor(null)} />}
      {removing && <RemoveGoalDialog goal={removing} onConfirm={() => removeGoal(removing)} onClose={() => setRemoving(null)} />}
      <Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} toastOptions={{
        style: { background: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)', fontFamily: 'inherit' },
        actionButtonStyle: { background: 'var(--primary)', color: 'var(--primary-foreground)' },
      }} />
    </AppShell>
  );
}
