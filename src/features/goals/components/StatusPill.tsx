import type { Verdict } from '../../forecast/index.ts';
import { VERDICTS, type Tone } from '../../../lib/copy.ts';

const TONES: Record<Tone, string> = { good: 'bg-good/12 text-good', warn: 'bg-warn/12 text-warn', bad: 'bg-bad/12 text-bad' };

/** `tracked`: a saved goal's status, rather than the verdict on one being set. */
export default function StatusPill({ verdict, tracked = false }: { verdict: Verdict; tracked?: boolean }) {
  const { label, status, tone } = VERDICTS[verdict];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>{tracked ? status : label}</span>;
}
