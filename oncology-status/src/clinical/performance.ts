// The performance status (rules P1 to P3).
import type { EcogRecord } from './types.ts';

/** P1: ECOG's grades and their words [Oken-1982]. */
export const ECOG_GRADES = [
  { rule: 'P1', grade: 0, words: 'Fully active, able to carry on all pre-disease performance without restriction.' },
  { rule: 'P1', grade: 1, words: 'Restricted in physically strenuous activity but ambulatory and able to carry out work of a light or sedentary nature.' },
  { rule: 'P1', grade: 2, words: 'Ambulatory and capable of all self-care but unable to carry out any work activities; up and about more than 50% of waking hours.' },
  { rule: 'P1', grade: 3, words: 'Capable of only limited self-care; confined to bed or chair more than 50% of waking hours.' },
  { rule: 'P1', grade: 4, words: 'Completely disabled; cannot carry on any self-care; totally confined to bed or chair.' },
  { rule: 'P1', grade: 5, words: 'Dead.' },
] as const;

/** P2: the latest observation (the later in the list at the same time) whose value is a whole number from 0 to 5. */
export function latestEcog(records: EcogRecord[]): EcogRecord | null {
  let best: EcogRecord | null = null;
  for (const r of records) {
    if (!Number.isInteger(r.value) || r.value < 0 || r.value > 5) continue;
    if (best === null || r.at >= best.at) best = r;
  }
  return best;
}
