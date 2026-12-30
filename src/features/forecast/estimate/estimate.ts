// Level and rate for an exercise someone has never logged: from the best related one they have, or
// from the level they say they're at.
import type { HistorySet } from '../../../../shared/api.ts';
import { localDate } from '../dates.ts';
import { levelFrom } from '../level.ts';
import { METRICS } from '../metrics.ts';
import { convertLevel, RELATIONS, similarity, type FamilyMember } from './relations.ts';
import type { Estimate, Metric } from '../types.ts';

/** Weeks of recent data after which more doesn't make a related exercise a better guide. */
const ENOUGH_WEEKS = 6;

/** The measure an exercise's level is converted in. */
const measureOf = (m: FamilyMember): Metric => ('ratio' in m ? 'e1rm' : 'reps');

function lookUp(exerciseId: string, metric: Metric) {
  const members = RELATIONS.families.find((f) => f.members.some((m) => m.id === exerciseId))?.members ?? [];
  const self = members.find((m) => m.id === exerciseId);
  if (!self || measureOf(self) !== metric) return null;
  return { self, relatives: members.filter((m) => m !== self) };
}

/** Ids of the exercises this one can be estimated from; none if it isn't in the table with this measure. */
export const relativesOf = (exerciseId: string, metric: Metric) => lookUp(exerciseId, metric)?.relatives.map((m) => m.id) ?? [];

/**
 * Tries the logged relatives best first: the most alike, with the most recent data.
 * `usesBodyweight`: the conversion depends on body weight. Without one there's then no estimate yet.
 */
export function estimateFrom(
  exerciseId: string,
  metric: Metric,
  logged: { id: string; sets: HistorySet[] }[],
  { bodyweightKg = null, now = Date.now() }: { bodyweightKg?: number | null; now?: number } = {},
): { estimate: Estimate | null; usesBodyweight: boolean } {
  const none = { estimate: null, usesBodyweight: false };
  const found = lookUp(exerciseId, metric);
  if (!found) return none;
  const { self, relatives } = found;

  const candidates = logged.flatMap(({ id, sets }) => {
    const member = relatives.find((m) => m.id === id);
    if (!member) return [];
    const own = levelFrom(sets, measureOf(member), now);
    if (!own) return [];
    return [{ member, level: own.current, rate: own.rate, lastDone: localDate(own.sessions.at(-1)!.t), score: similarity(self, member) * (1 + Math.min(ENOUGH_WEEKS, own.recentWeeks)) }];
  }).sort((a, b) => b.score - a.score);

  const { typicalRate, maxEstimate } = METRICS[metric];
  let usesBodyweight = false;
  for (const { member, level, rate, lastDone } of candidates) {
    if (measureOf(member) !== metric) usesBodyweight = true;
    if (usesBodyweight && !bodyweightKg) return { estimate: null, usesBodyweight };
    const convert = (v: number) => convertLevel(member, self, v, bodyweightKg ?? undefined);
    const start = convert(level);
    if (start === null) continue;
    // A week's progress, converted: +1% on a bench press isn't +1% push-ups.
    const gain = convert(level + rate)! - start;
    // Being stuck on one exercise doesn't mean being stuck on a new one.
    const estimate: Estimate = { from: member.title, level: Math.min(start, maxEstimate), rate: gain > 0 ? gain : typicalRate(start), lastDone };
    if (start > maxEstimate) estimate.rate = Math.min(estimate.rate, typicalRate(maxEstimate));
    return { estimate, usesBodyweight };
  }
  return { ...none, usesBodyweight };
}

/**
 * An estimate on the user's own number. The pace is that of the first of `alike` that has been going up
 * lately, for the same gain in strength; otherwise a typical one.
 */
export function estimateFromLevel(
  level: number,
  metric: Metric,
  alike: { title: string; sets: HistorySet[] }[],
  { now = Date.now() }: { now?: number } = {},
): Estimate {
  const { strength, typicalRate } = METRICS[metric];
  for (const { title, sets } of alike) {
    const own = levelFrom(sets, metric, now);
    if (!own?.fit || own.rate <= 0 || own.current <= 0) continue;
    return { typed: true, from: title, level, rate: (own.rate / strength(own.current)) * strength(level) };
  }
  return { typed: true, level, rate: typicalRate(level) };
}
