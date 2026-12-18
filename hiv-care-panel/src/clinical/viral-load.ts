// The viral load rules (spec, "The clinical rules"): V1 to V6. Pure: values in, values out. Dates
// are `YYYY-MM-DD` strings on the clinic's calendar and nothing reads the clock; today is given.
// NOT VERIFIED by the project owner: the thresholds are read from summaries of WHO publications.
import { addMonths } from './dates.ts';

/** The rules, by number, as one table: what each says and where it comes from. */
export const VL_RULES = {
  V1a: { rule: 'A numeric viral load over 1000 copies/mL reads "Not suppressed".', source: 'WHO-2023; WHO-2021' },
  V1b: { rule: 'A numeric viral load of 1000 copies/mL or less reads "Suppressed". 0 reads "Suppressed".', source: 'WHO-2023' },
  V1c: { rule: 'A coded result that is the site\'s "not detected" or "beyond detectable limit" reads "Undetectable".', source: 'WHO-2023' },
  V1d: { rule: 'Any other coded result is shown by name with no reading, and does not count as a result for V2.', source: "Module's own" },
  V2a: { rule: 'Due 6 months after ART was started if no result has been recorded on or after that date.', source: 'WHO-2021' },
  V2b: { rule: 'If the only results since ART started were before 9 months on ART, due 12 months after ART was started.', source: 'WHO-2021; the 9-month cut is the module\'s reading' },
  V2c: { rule: 'Otherwise due 12 months after the latest result.', source: 'WHO-2021' },
  V2d: { rule: 'If the latest result on or after the ART start date reads "Not suppressed", due 3 months after it, whatever V2a to V2c say.', source: 'WHO-2021' },
  V3: { rule: '"Overdue" when today is after the due date; on the due date itself it is not.', source: "Module's own" },
  V4: { rule: 'No due date for a patient not enrolled now, or with no ART start date. Results are still read.', source: "Module's own" },
  V5: { rule: '"Latest" is by date and time of observation; at the same time the numeric result is the latest.', source: "Module's own" },
  V6: { rule: 'Months are calendar months; a day the month lacks is the month\'s last day.', source: "Module's own" },
} as const;

/** The threshold of V1a and V1b, in copies/mL. */
export const SUPPRESSION_THRESHOLD = 1000;
export const VL_THRESHOLD_NOTE = 'Thresholds: WHO 2021 and 2023, not verified by the project owner.';

export type Reading = 'undetectable' | 'suppressed' | 'notSuppressed' | 'unread';

/** One viral load result. `at` is the time of observation, `YYYY-MM-DDTHH:MM`, as the backend wrote it. */
export interface VlResult {
  at: string;
  kind: 'numeric' | 'coded';
  /** A number for a numeric result; the answer's concept id for a coded one. */
  value: number | string;
}

/** A result with its reading, as the screens and rule V2 use it. */
export interface ReadResult extends VlResult {
  reading: Reading;
}

export interface VlSettings {
  /** The concept ids of the two coded answers that read "Undetectable". */
  notDetected: string;
  beyondDetectableLimit: string;
}

/** Rules V1a to V1d. */
export function readViralLoad(result: VlResult, settings: VlSettings): Reading {
  if (result.kind === 'numeric') {
    const n = Number(result.value);
    if (!Number.isFinite(n)) return 'unread';
    return n > SUPPRESSION_THRESHOLD ? 'notSuppressed' : 'suppressed';
  }
  const id = String(result.value);
  if (id !== '' && (id === settings.notDetected || id === settings.beyondDetectableLimit)) return 'undetectable';
  return 'unread';
}

/** The day of a time of observation. */
export const dayOf = (at: string): string => at.slice(0, 10);

/** Rule V5: the latest by date and time; at the same time, a numeric result before a coded one. */
export function latestResult<T extends { at: string; kind: 'numeric' | 'coded' }>(
  results: readonly T[],
): T | undefined {
  let best: T | undefined;
  for (const r of results) {
    if (
      best === undefined ||
      r.at > best.at ||
      (r.at === best.at && r.kind === 'numeric' && best.kind === 'coded')
    ) {
      best = r;
    }
  }
  return best;
}

export type Due = { due: string } | { reason: 'notEnrolled' | 'noArtStart' };

/** Which of V2a to V2d fixed the due date (for the words of the "overdue" notice). */
export type DueBasis = 'art6' | 'art12' | 'last12' | 'notSuppressed3';

interface DueInput {
  enrolled: boolean;
  artStartDate?: string | null;
  results: readonly { at: string; kind: 'numeric' | 'coded'; reading: Reading }[];
}

/** Rules V2 and V4, with the rule that decided and the result it counted from. */
export function workOutDue(
  input: DueInput,
): { due: string; basis: DueBasis; from?: string } | { reason: 'notEnrolled' | 'noArtStart' } {
  if (!input.enrolled) return { reason: 'notEnrolled' };
  const art = input.artStartDate;
  if (!art) return { reason: 'noArtStart' };
  const since = input.results.filter((r) => r.reading !== 'unread' && dayOf(r.at) >= art);
  const latest = latestResult(since);
  if (latest === undefined) return { due: addMonths(art, 6), basis: 'art6' }; // V2a
  if (latest.reading === 'notSuppressed') {
    return { due: addMonths(dayOf(latest.at), 3), basis: 'notSuppressed3', from: dayOf(latest.at) }; // V2d
  }
  if (since.every((r) => dayOf(r.at) < addMonths(art, 9))) return { due: addMonths(art, 12), basis: 'art12' }; // V2b
  return { due: addMonths(dayOf(latest.at), 12), basis: 'last12', from: dayOf(latest.at) }; // V2c
}

/**
 * Rules V2 and V4. `results` carry their reading; results that read as `unread` do not count (V1d).
 * `artStartDate` is empty or missing when none is recorded.
 */
export function nextViralLoadDue(input: DueInput): Due {
  const worked = workOutDue(input);
  return 'due' in worked ? { due: worked.due } : worked;
}

/** Rule V3. */
export function isOverdue(due: string, today: string): boolean {
  return today > due;
}
