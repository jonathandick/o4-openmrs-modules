// Index testing (spec rules I1, X1 to X4, T0 to T6). Nothing here reads the clock.
import { addDays, addMonths } from './dates.ts';
import type { Role } from './contacts.ts';

export interface Enrolment {
  dateEnrolled: string;
  dateCompleted: string | null;
}

export type TestResult = 'positive' | 'negative' | 'inconclusive';

export interface ResultIn {
  datetime: string;
  result: TestResult | null;
}

/** The table of who is counted for index testing. `patientUnder15`: `null` any; `true` under 15; `false` 15 or more or unknown. */
export const ELIGIBILITY: ReadonlyArray<{ rule: string; role: Role; patientUnder15: boolean | null; counted: boolean }> = [
  { rule: 'X1', role: 'partner', patientUnder15: null, counted: true },
  { rule: 'X2', role: 'child', patientUnder15: null, counted: true },
  { rule: 'X3', role: 'parent', patientUnder15: true, counted: true },
  { rule: 'X3', role: 'parent', patientUnder15: false, counted: false },
  { rule: 'X3', role: 'sibling', patientUnder15: true, counted: true },
  { rule: 'X3', role: 'sibling', patientUnder15: false, counted: false },
  { rule: 'X4', role: 'other', patientUnder15: null, counted: false },
];

/** I1: in care on an enrolment started on or before today and not completed on or before today. */
export function inHivCare(enrolments: Enrolment[], today: string): { since: string } | null {
  const open = enrolments
    .filter((e) => e.dateEnrolled <= today && (e.dateCompleted === null || e.dateCompleted > today))
    .map((e) => e.dateEnrolled)
    .sort();
  return open[0] === undefined ? null : { since: open[0] };
}

/** X1 to X4. A contact who is dead, or whose relationship has ended, is not counted. */
export function countedForTesting(input: {
  role: Role;
  patientAgeYears: number | null;
  current: boolean;
  dead: boolean;
}): boolean {
  if (!input.current || input.dead) return false;
  const under15 = input.patientAgeYears !== null && input.patientAgeYears < 15;
  const line = ELIGIBILITY.find((l) => l.role === input.role && (l.patientUnder15 === null || l.patientUnder15 === under15));
  return line?.counted ?? false;
}

export type TestingStatus = 'notRegistered' | 'neverTested' | 'negative' | 'inconclusive' | 'positive';

export interface Testing {
  status: TestingStatus;
  resultDate: string | null;
  inCareSince: string | null;
  dueFrom: string | null;
  due: boolean;
}

const TIE_ORDER: Record<TestResult, number> = { negative: 0, inconclusive: 1, positive: 2 };

/** T1 to T6, for a counted contact. */
export function testingStatus(input: {
  isPatient: boolean;
  results: ResultIn[];
  enrolments: Enrolment[];
  today: string;
  retestIntervalMonths: number;
}): Testing {
  const { today } = input;
  if (!input.isPatient) {
    return { status: 'notRegistered', resultDate: null, inCareSince: null, dueFrom: today, due: true };
  }
  const results = input.results
    .filter((r): r is { datetime: string; result: TestResult } => r.result !== null && r.datetime.slice(0, 10) <= today)
    .sort((a, b) => (a.datetime < b.datetime ? -1 : a.datetime > b.datetime ? 1 : TIE_ORDER[a.result] - TIE_ORDER[b.result]));
  const starts = input.enrolments.map((e) => e.dateEnrolled).sort();
  const inCareSince = starts[0] ?? null;
  const firstPositive = results.find((r) => r.result === 'positive');
  if (firstPositive !== undefined || inCareSince !== null) {
    return {
      status: 'positive',
      resultDate: firstPositive === undefined ? null : firstPositive.datetime.slice(0, 10),
      inCareSince,
      dueFrom: null,
      due: false,
    };
  }
  const latest = results.at(-1);
  if (latest === undefined) {
    return { status: 'neverTested', resultDate: null, inCareSince: null, dueFrom: today, due: true };
  }
  const date = latest.datetime.slice(0, 10);
  const dueFrom = latest.result === 'negative' ? addMonths(date, input.retestIntervalMonths) : addDays(date, 14);
  return { status: latest.result, resultDate: date, inCareSince: null, dueFrom, due: today >= dueFrom };
}
