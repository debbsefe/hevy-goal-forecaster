import type { ReactNode } from 'react';
import type { Tone } from '../lib/copy.ts';

const TONES: Record<Tone, string> = {
  good: 'border-good/30 bg-good/10 text-good',
  warn: 'border-warn/30 bg-warn/10 text-warn',
  bad: 'border-bad/30 bg-bad/10 text-bad',
};

/** A short message in a coloured box. */
export default function Notice({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <p role="status" className={`rounded-lg border px-4 py-3 text-sm ${TONES[tone]}`}>{children}</p>;
}
