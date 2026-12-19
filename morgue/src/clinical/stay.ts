// H1, H2. Pure.
import { daysBetweenDates } from './time.ts';

export type Band = 'short' | 'medium' | 'long';

export const STAY_BANDS: { band: Band; from: number; to: number | null }[] = [
  { band: 'short', from: 1, to: 3 },
  { band: 'medium', from: 4, to: 7 },
  { band: 'long', from: 8, to: null },
];

/** H1: calendar days from the day of admission (day 1) to the day of `until`. */
export function daysHeld(admittedAt: string, until: string): number {
  return daysBetweenDates(admittedAt.slice(0, 10), until.slice(0, 10)) + 1;
}

/** H2 */
export function stayBand(days: number): Band {
  const hit = STAY_BANDS.find((b) => days >= b.from && (b.to === null || days <= b.to));
  return hit ? hit.band : days < 1 ? 'short' : 'long';
}
