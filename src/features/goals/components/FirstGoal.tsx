import { ChevronRight, Search } from 'lucide-react';
import { useSuggestions } from '../hooks/useSuggestions.ts';
import { fmt, niceDate } from '../../../lib/format.ts';
import { toDraft } from '../model/goals.ts';
import { PROVIDER } from '../../../../shared/provider.ts';
import type { PageProps } from '../../../pages/props.ts';
import Cover from '../../covers/components/Cover.tsx';
import { Skeleton } from '../../../components/ui/skeleton.tsx';

const CHOICE = 'flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring';

/** Shown while there are no active goals: pick a suggested one, or any exercise. */
export default function FirstGoal({ account, actions }: Pick<PageProps, 'account' | 'actions'>) {
  const suggestions = useSuggestions(account.exercises, account.signOut);
  return (
    <section className="mx-auto grid w-full max-w-xl gap-6 pt-6 sm:pt-12">
      <div className="grid gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">What do you want to achieve?</h1>
        <p className="text-muted-foreground">
          {suggestions?.length === 0 ? 'Pick an exercise, a target and a date.' : `Suggested from what you train most in ${PROVIDER}. You can change the numbers next.`}
        </p>
      </div>
      <ul className="grid gap-3">
        {!suggestions && [0, 1, 2].map((i) => <li key={i}><Skeleton className="h-22 rounded-xl" /></li>)}
        {suggestions?.map((g) => (
          <li key={g.exerciseId}>
            <button className={CHOICE} onClick={() => actions.newGoal(toDraft(g))}>
              <Cover title={g.title} className="h-14 w-20 rounded-lg" />
              <span className="flex-1">
                <span className="block font-medium">{g.title}</span>
                <span className="block text-sm text-muted-foreground">{fmt(g.target, g.metric)} by {niceDate(g.deadline)}</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
        <li>
          <button className={`${CHOICE} border-dashed bg-transparent`} onClick={() => actions.newGoal()}>
            <span className="flex-1 font-medium">Choose another exercise</span>
            <Search className="size-5 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>
  );
}
