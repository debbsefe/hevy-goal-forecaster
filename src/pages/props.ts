import type { GoalActions } from '../features/goals/hooks/useGoalActions.ts';
import type { Account } from '../features/account/hooks/useAccount.ts';
import type { GoalProgress } from '../features/goals/model/progress.ts';

/** What every signed-in page gets. */
export interface PageProps {
  account: Account;
  progress: GoalProgress[];
  actions: GoalActions;
}
