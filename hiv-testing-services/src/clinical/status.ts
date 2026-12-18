// The client's status, worked out from their saved tests and programme enrolments (rules S1 to S8).
// Pure: dates are `YYYY-MM-DD` strings, date-times `YYYY-MM-DDTHH:MM`, on the clinic's calendar;
// "today" is handed in and nothing here reads the clock.
import { addDays, addMonths } from './dates.ts';
import type { FinalResult } from './algorithm.ts';

export interface Linkage {
  linked: boolean;
  /** The date linked (`YYYY-MM-DD`), when one was given. */
  date: string | null;
  /** The reason not linked (a concept id), when one was given. */
  reason: string | null;
  /** When the answer was recorded; a later one replaces an earlier one (S8). Compared as text. */
  recordedAt: string;
}

export interface SavedTest {
  id: string;
  /** `YYYY-MM-DDTHH:MM` */
  datetime: string;
  final: FinalResult;
  linkage: Linkage[];
}

export interface Enrolment {
  dateEnrolled: string;
  dateCompleted: string | null;
}

export interface Conflict {
  laterDate: string;
  laterFinal: 'negative' | 'inconclusive';
}

export type TestingStatus =
  | { status: 'neverTested' }
  | { status: 'negative' | 'inconclusive'; testDate: string; retestFrom: string; retestDue: boolean }
  | {
      status: 'positiveNotLinked';
      positiveDate: string;
      positiveTestId: string;
      reasonNotLinked: string | null;
      conflicting: Conflict | null;
    }
  | {
      status: 'positiveLinked';
      positiveDate: string;
      linkedOn: string;
      linkedBy: 'recorded' | 'enrolment';
      conflicting: Conflict | null;
    };

/** S7: at the same date and time, Positive counts as later than Inconclusive, Inconclusive than Negative. */
const RANK: Record<FinalResult, number> = { negative: 0, inconclusive: 1, positive: 2 };

const dayOf = (datetime: string) => datetime.slice(0, 10);

/** Oldest first, by date and time, then by S7. */
function inOrder(tests: readonly SavedTest[]): SavedTest[] {
  return [...tests].sort(
    (a, b) => a.datetime.localeCompare(b.datetime) || RANK[a.final] - RANK[b.final] || a.id.localeCompare(b.id),
  );
}

/** S8: the linkage answer of a test that counts: the one recorded last. */
export function effectiveLinkage(test: SavedTest): Linkage | undefined {
  return [...test.linkage].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).at(-1);
}

/** The latest recorded "not linked" among the positive tests (the status line names its reason). */
export function lastNotLinked(tests: readonly SavedTest[]): (Linkage & { testId: string }) | undefined {
  return tests
    .filter((t) => t.final === 'positive')
    .flatMap((t) => {
      const l = effectiveLinkage(t);
      return l !== undefined && !l.linked ? [{ ...l, testId: t.id }] : [];
    })
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
    .at(-1);
}

export function testingStatus(input: {
  tests: readonly SavedTest[];
  enrolments: readonly Enrolment[];
  today: string;
  retestIntervalMonths: number;
  inconclusiveRetestDays: number;
}): TestingStatus {
  const ordered = inOrder(input.tests);
  const latest = ordered.at(-1);
  // S1
  if (latest === undefined) return { status: 'neverTested' };

  const firstPositiveIndex = ordered.findIndex((t) => t.final === 'positive');
  if (firstPositiveIndex === -1) {
    // S3, S4: the latest test decides.
    const testDate = dayOf(latest.datetime);
    if (latest.final === 'negative') {
      const retestFrom = addMonths(testDate, input.retestIntervalMonths);
      return { status: 'negative', testDate, retestFrom, retestDue: input.today >= retestFrom };
    }
    const retestFrom = addDays(testDate, input.inconclusiveRetestDays);
    return { status: 'inconclusive', testDate, retestFrom, retestDue: input.today >= retestFrom };
  }

  // S2: positive, dated by the earliest positive test.
  const positives = ordered.filter((t) => t.final === 'positive');
  const positiveDate = dayOf((ordered[firstPositiveIndex] as SavedTest).datetime);
  // S6: the earliest later test that is negative or inconclusive.
  const later = ordered.slice(firstPositiveIndex + 1).find((t) => t.final !== 'positive');
  const conflicting: Conflict | null =
    later === undefined
      ? null
      : { laterDate: dayOf(later.datetime), laterFinal: later.final as 'negative' | 'inconclusive' };

  // S5: linked by a recorded "Yes" on any positive test (the earliest date), else by an enrolment.
  const recorded = positives
    .flatMap((t) => {
      const l = effectiveLinkage(t);
      return l !== undefined && l.linked ? [l.date ?? dayOf(t.datetime)] : [];
    })
    .sort()[0];
  if (recorded !== undefined) {
    return { status: 'positiveLinked', positiveDate, linkedOn: recorded, linkedBy: 'recorded', conflicting };
  }
  const enrolled = input.enrolments.map((e) => e.dateEnrolled).sort()[0];
  if (enrolled !== undefined) {
    return { status: 'positiveLinked', positiveDate, linkedOn: enrolled, linkedBy: 'enrolment', conflicting };
  }
  const notLinked = lastNotLinked(input.tests);
  return {
    status: 'positiveNotLinked',
    positiveDate,
    positiveTestId: (positives.at(-1) as SavedTest).id,
    reasonNotLinked: notLinked?.reason ?? null,
    conflicting,
  };
}
