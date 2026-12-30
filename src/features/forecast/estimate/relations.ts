/**
 * Related exercises: data/exercise-relations.json, written once with AI, reviewed, committed.
 *
 * Exercises are grouped into families of the same movement (horizontal press, squat, row…).
 * Inside a family every member's level converts to a shared strength unit, so a level in one
 * member gives an estimate for any other:
 *
 * - `ratio` (weight exercises): member 1RM = ratio × family unit. The family's main lift is 1.
 *   Dumbbell lifts are per dumbbell, as Hevy logs them.
 * - `bodyweight` (rep exercises): one rep at body weight equals `bodyweight` × body weight
 *   in the family unit; max reps convert with the Epley formula (1RM = load × (1 + reps/30)).
 * - `fit` (0–1): how well this member's level carries over. 1 for the main lift and close
 *   variants, lower for machines (loads differ by brand) and endurance-type moves.
 *
 * Reps convert to reps without body weight (it cancels out); reps to weight needs it.
 */
import data from '../../../../data/exercise-relations.json' with { type: 'json' };

export type WeightMember = { id: string; title: string; ratio: number; fit: number };
export type RepsMember = { id: string; title: string; bodyweight: number; fit: number };
export type FamilyMember = WeightMember | RepsMember;
export type ExerciseFamily = { id: string; name: string; members: FamilyMember[] };
export type ExerciseRelations = { version: 1; families: ExerciseFamily[] };

export const RELATIONS = data as ExerciseRelations;

/** How alike two members of the same family are, 0–1. */
export const similarity = (a: FamilyMember, b: FamilyMember) => a.fit * b.fit;

/**
 * Converts a level (1RM in kg, or max reps) from one family member to another.
 * Null when body weight is needed and not given. Below one rep, even below zero, when it isn't enough
 * for a single one: how far below says how much strength is missing.
 */
export function convertLevel(from: FamilyMember, to: FamilyMember, level: number, bodyweightKg?: number): number | null {
  const bothReps = 'bodyweight' in from && 'bodyweight' in to;
  const bw = bodyweightKg ?? (bothReps ? 1 : null);
  if (bw === null && ('bodyweight' in from || 'bodyweight' in to)) return null;

  const unit = 'ratio' in from ? level / from.ratio : from.bodyweight * bw! * (1 + level / 30); // Epley, inverted below
  if ('ratio' in to) return unit * to.ratio;
  return 30 * (unit / (to.bodyweight * bw!) - 1);
}
