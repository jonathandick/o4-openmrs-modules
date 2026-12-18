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

/**
 * One viral load result, as an observation: its date and time on the clinic's calendar
 * (`YYYY-MM-DDTHH:MM`) and its value, a number (an observation of the numeric concept) or a coded
 * answer (an observation of the qualitative concept). `reading` is given by the caller to the
 * due-date rule, which takes no settings and so cannot read a coded result itself.
 */
export interface VlResult {
  obsDatetime: string;
  value: number | { uuid: string; display: string };
  reading?: Reading;
}

export interface VlSettings {
  concepts: { viralLoadNotDetected: string; viralLoadBeyondDetectableLimit: string };
}

/** Rules V1a to V1d. */
export function readViralLoad(result: VlResult, settings: VlSettings): Reading {
  const v = result.value;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return 'unread';
    return v > SUPPRESSION_THRESHOLD ? 'notSuppressed' : 'suppressed';
  }
  const { viralLoadNotDetected, viralLoadBeyondDetectableLimit } = settings.concepts;
  if (v.uuid !== '' && (v.uuid === viralLoadNotDetected || v.uuid === viralLoadBeyondDetectableLimit)) {
    return 'undetectable';
  }
  return 'unread';
}

/** The day of a time of observation. */
export const dayOf = (at: string): string => at.slice(0, 10);

/** Rule V5: the latest by date and time; at the same time, a numeric result before a coded one. */
export function latestResult<T extends { obsDatetime: string; value: unknown }>(
  results: readonly T[],
): T | undefined {
  let best: T | undefined;
  for (const r of results) {
    if (
      best === undefined ||
      r.obsDatetime > best.obsDatetime ||
      (r.obsDatetime === best.obsDatetime && typeof r.value === 'number' && typeof best.value !== 'number')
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
  results: readonly VlResult[];
}

/** Rules V2 and V4, with the rule that decided and the result it counted from. */
export function workOutDue(
  input: DueInput,
): { due: string; basis: DueBasis; from?: string } | { reason: 'notEnrolled' | 'noArtStart' } {
  if (!input.enrolled) return { reason: 'notEnrolled' };
  const art = input.artStartDate;
  if (!art) return { reason: 'noArtStart' };
  const since = input.results.filter(
    (r) => r.reading !== undefined && r.reading !== 'unread' && dayOf(r.obsDatetime) >= art,
  );
  const latest = latestResult(since);
  if (latest === undefined) return { due: addMonths(art, 6), basis: 'art6' }; // V2a
  const last = dayOf(latest.obsDatetime);
  if (latest.reading === 'notSuppressed') return { due: addMonths(last, 3), basis: 'notSuppressed3', from: last }; // V2d
  if (since.every((r) => dayOf(r.obsDatetime) < addMonths(art, 9))) return { due: addMonths(art, 12), basis: 'art12' }; // V2b
  return { due: addMonths(last, 12), basis: 'last12', from: last }; // V2c
}

/**
 * Rules V2 and V4. Results that read as `unread` do not count (V1d). `artStartDate` is empty or
 * missing when none is recorded.
 */
export function nextViralLoadDue(input: DueInput): Due {
  const worked = workOutDue(input);
  return 'due' in worked ? { due: worked.due } : worked;
}

/** Rule V3. */
export function isOverdue(due: string, today: string): boolean {
  return today > due;
}
