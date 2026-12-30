import type { GoalProgress } from '../model/progress.ts';
import { currentText, fmt, niceDate } from '../../../lib/format.ts';
import { links } from '../../../lib/routes.ts';
import { Card } from '../../../components/ui/card.tsx';
import { Skeleton } from '../../../components/ui/skeleton.tsx';
import Cover from '../../covers/components/Cover.tsx';
import GoalBar from './GoalBar.tsx';
import Sparkline from './Sparkline.tsx';
import StatusPill from './StatusPill.tsx';

/** One active goal in the list: how far along, and whether it's on pace. */
export default function GoalCard({ goal, result, error, loading }: GoalProgress) {
  return (
    <a href={links.goal(goal)} className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full gap-4 p-5 shadow-none group-hover:border-foreground/40">
        <div className="flex items-center gap-3">
          <Cover title={goal.title} cover={goal.cover} className="size-11 rounded-lg" />
          <h2 className="min-w-0 flex-1 font-medium">{goal.title}</h2>
          {result && <StatusPill verdict={result.verdict} tracked />}
        </div>
        {loading && <Skeleton className="h-20" />}
        {error && <p className="text-sm text-bad">{error}</p>}
        {result && (
          <>
            <div className="flex items-end justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{currentText(result)}</span> of {fmt(goal.target, goal.metric)}
              </p>
              <Sparkline result={result} />
            </div>
            <GoalBar goal={goal} result={result} />
          </>
        )}
        <p className="text-sm text-muted-foreground">
          By {niceDate(goal.deadline)}{result && result.weeksLeft > 0 && `, ${weeksLeft(result.weeksLeft)}`}
        </p>
      </Card>
    </a>
  );
}

const weeksLeft = (weeks: number) => (weeks < 1.5 ? 'about a week left' : `${Math.round(weeks)} weeks left`);
