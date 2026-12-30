import { Circle, CircleCheck } from 'lucide-react';
import { progressShare, shareOfGoal, type GoalProgress } from '../model/progress.ts';
import { planShort } from '../../../lib/copy.ts';
import { currentText, fmt } from '../../../lib/format.ts';
import { links } from '../../../lib/routes.ts';
import Cover from '../../covers/components/Cover.tsx';
import StatusPill from './StatusPill.tsx';

/** A goal as a picture card, for Home: how far along it is, and what to hit this week. */
export default function GoalCover({ goal, result: r, className = '' }: GoalProgress & { className?: string }) {
  const planned = r?.tracking?.expected;
  const week = r?.thisWeek;
  return (
    <a href={links.goal(goal)} className={`group relative isolate flex min-h-88 flex-col justify-between overflow-hidden rounded-xl p-5 text-white outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${className}`}>
      <Cover title={goal.title} cover={goal.cover} className="absolute inset-0 -z-20 size-full transition-transform duration-500 group-hover:scale-103 motion-reduce:transition-none" />
      <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/95 via-black/45 via-55% to-transparent" aria-hidden="true" />
      <span className="flex self-end rounded-full bg-card">{r && <StatusPill verdict={r.verdict} tracked />}</span>
      <span className="grid gap-3">
        <span>
          <span className="block text-2xl leading-tight font-bold tracking-tight text-balance">{goal.title}</span>
          <span className="mt-1 block text-white/80">
            {r && <><b className="font-semibold text-white tabular-nums">{currentText(r)}</b> of </>}{!r && 'Target '}{fmt(goal.target, goal.metric)}
          </span>
        </span>
        {r && (
          <span className="relative block h-1.5 rounded-full bg-white/30" aria-hidden="true">
            <span className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${progressShare(goal, r) * 100}%` }} />
            {planned != null && <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-white" style={{ left: `${shareOfGoal(goal, planned) * 100}%` }} />}
          </span>
        )}
        {week && (
          <span className="flex items-center gap-2 border-t border-white/20 pt-3 text-sm">
            <span className="flex-1 text-white/80">This week</span>
            <b className="font-semibold tabular-nums">{planShort(week.plan)}</b>
            {week.done ? <CircleCheck className="size-5" aria-label="Done" /> : <Circle className="size-5 text-white/60" aria-label="To do" />}
          </span>
        )}
      </span>
    </a>
  );
}
