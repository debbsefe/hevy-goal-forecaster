import type { GoalProgress } from '../lib/progress.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { links } from '../lib/routes.ts';
import { Card } from './ui/card.tsx';
import { Progress } from './ui/progress.tsx';
import { Skeleton } from './ui/skeleton.tsx';
import StatusPill from './StatusPill.tsx';

/** One active goal in the list: how far along, and whether it's on pace. */
export default function GoalCard({ goal, result, error, loading }: GoalProgress) {
  return (
    <a href={links.goal(goal)} className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full gap-4 p-5 shadow-none group-hover:border-foreground/40">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">{goal.title}</h2>
          {result && <StatusPill verdict={result.verdict} tracked />}
        </div>
        {loading && <Skeleton className="h-14" />}
        {error && <p className="text-sm text-bad">{error}</p>}
        {result && (
          <>
            <p className="text-sm text-muted-foreground">
              <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{result.current}</span> of {fmt(goal.target, goal.metric)}
            </p>
            <Progress value={Math.min(100, (result.currentRaw / goal.target) * 100)} aria-label={`${goal.title}: ${result.current} of ${fmt(goal.target, goal.metric)}`} />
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
