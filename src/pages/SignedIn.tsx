import { Toaster } from 'sonner';
import type { Account } from '../features/account/hooks/useAccount.ts';
import { useGoalActions } from '../features/goals/hooks/useGoalActions.ts';
import { useGoalProgress } from '../features/goals/hooks/useGoalProgress.ts';
import { useRoute } from '../hooks/useRoute.ts';
import { useSavedGoals } from '../features/goals/hooks/useSavedGoals.ts';
import AppShell from '../components/AppShell.tsx';
import ChangeGoalDialog from '../features/goals/components/ChangeGoalDialog.tsx';
import CoverDialog from '../features/covers/components/CoverDialog.tsx';
import GoalDialog from '../features/goals/components/GoalDialog.tsx';
import RemoveGoalDialog from '../features/goals/components/RemoveGoalDialog.tsx';
import Notice from '../components/Notice.tsx';
import GoalPage from './GoalPage.tsx';
import GoalsPage from './GoalsPage.tsx';
import HomePage from './HomePage.tsx';
import SettingsPage from './SettingsPage.tsx';

/** Everything behind the login: the goals and their progress, the page for the address, and the dialogs over it. */
export default function SignedIn({ account }: { account: Account }) {
  const route = useRoute();
  const saved = useSavedGoals(account.owner);
  const progress = useGoalProgress(saved, account.signOut);
  const { actions, open, close, saveGoal, removeGoal, setCover } = useGoalActions(saved);

  const props = { account, progress, actions };
  return (
    <AppShell route={route} user={account.status?.user ?? null} onNewGoal={() => actions.newGoal()}>
      {account.error && <Notice tone="bad">{account.error}</Notice>}
      {route.page === 'home' && <HomePage {...props} />}
      {route.page === 'goals' && <GoalsPage {...props} />}
      {route.page === 'goal' && <GoalPage {...props} id={route.id} />}
      {route.page === 'settings' && <SettingsPage account={account} saved={saved} />}
      {open.goal && <GoalDialog open={open.goal} account={account} goals={saved.goals} onSave={saveGoal} onClose={close.goal} />}
      {open.change && <ChangeGoalDialog change={open.change} onConfirm={(goal) => saveGoal(goal, null)} onClose={close.change} />}
      {open.cover && <CoverDialog goal={open.cover} onPick={setCover} onClose={close.cover} />}
      {open.remove && <RemoveGoalDialog goal={open.remove} onConfirm={removeGoal} onClose={close.remove} />}
      <Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} toastOptions={{
        style: { background: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)', fontFamily: 'inherit' },
        actionButtonStyle: { background: 'var(--primary)', color: 'var(--primary-foreground)' },
      }} />
    </AppShell>
  );
}
