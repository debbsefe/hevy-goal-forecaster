// The picture on a goal: one of ours, picked from the exercise's name, or a photo the user chose.
// Ids only; the image files are matched to them in components/Cover.tsx.
export const COVERS = ['bench', 'rack', 'rings', 'kettlebell', 'dumbbells', 'plates'] as const;
export type CoverId = (typeof COVERS)[number];

export const COVER_NAMES: Record<CoverId, string> = {
  bench: 'Barbell on the floor', rack: 'Barbell in a rack', rings: 'Gym rings',
  kettlebell: 'Kettlebells', dumbbells: 'Dumbbells', plates: 'Weight plates',
};

// First match wins, so equipment comes before movements ("Squat (Dumbbell)" shows dumbbells).
const MATCHES: [RegExp, CoverId][] = [
  [/dumbbell|curl|lateral raise/i, 'dumbbells'],
  [/kettlebell|push[- ]?up|sit[- ]?up|crunch|plank|burpee|lunge/i, 'kettlebell'],
  [/pull[- ]?up|chin[- ]?up|muscle[- ]?up|dip|ring|inverted row|leg raise/i, 'rings'],
  [/squat|overhead|shoulder press|rack/i, 'rack'],
  [/bench|deadlift|barbell|clean|snatch/i, 'bench'],
];

export const isCoverId = (v: unknown): v is CoverId => COVERS.includes(v as CoverId);

/** A picture that suits the exercise, for goals without a chosen one. */
export const defaultCover = (title: string): CoverId => MATCHES.find(([name]) => name.test(title))?.[1] ?? 'plates';

/** What a saved goal may hold: one of our ids, or a photo as a data URL (never a link to another site). */
export const isCover = (v: unknown): v is string =>
  isCoverId(v) || (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v));
