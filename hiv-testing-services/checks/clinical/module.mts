// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by HTS_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported:
// algorithm.ts, status.ts and dates.ts in src/clinical/, and the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's
// differ, the difference is in this file and is said in ../README.md.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['HTS_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- algorithm.ts ----

export type TestResult = 'reactive' | 'nonReactive' | 'invalid' | null;
export type Final = 'positive' | 'negative' | 'inconclusive';
export type Next = 'confirmatory' | 'repeatScreening' | 'repeatConfirmatory' | null;
export type Rule = 'A0' | 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6';

export interface AlgorithmLine {
  rule: Rule;
  screening: TestResult;
  confirmatory: TestResult | 'any';
  final: Final | null;
  next: Next;
}

const algorithm = await load('algorithm.ts');
export const ALGORITHM_TABLE = algorithm['ALGORITHM_TABLE'] as AlgorithmLine[];
export const finalResult = algorithm['finalResult'] as (a: { screening: TestResult; confirmatory: TestResult }) => {
  final: Final | null;
  next: Next;
  rule: Rule;
};

// ---- status.ts ----

export interface Linkage {
  linked: boolean;
  date: string | null; // YYYY-MM-DD
  reason: string | null; // a concept id
  recordedAt: string; // YYYY-MM-DDTHH:MM
}
export interface Test {
  id: string;
  datetime: string; // YYYY-MM-DDTHH:MM
  final: Final;
  linkage: Linkage[];
}
export interface Enrolment {
  dateEnrolled: string;
  dateCompleted: string | null;
}
export interface Conflicting {
  laterDate: string;
  laterFinal: 'negative' | 'inconclusive';
}
export type Status =
  | { status: 'neverTested' }
  | { status: 'negative' | 'inconclusive'; testDate: string; retestFrom: string; retestDue: boolean }
  | {
      status: 'positiveNotLinked';
      positiveDate: string;
      positiveTestId: string;
      reasonNotLinked: string | null;
      conflicting: Conflicting | null;
    }
  | { status: 'positiveLinked'; positiveDate: string; linkedOn: string; linkedBy: 'recorded' | 'enrolment'; conflicting: Conflicting | null };

const status = await load('status.ts');
export const testingStatus = status['testingStatus'] as (a: {
  tests: Test[];
  enrolments: Enrolment[];
  today: string;
  retestIntervalMonths: number;
  inconclusiveRetestDays: number;
}) => Status;

// ---- dates.ts ----

const dates = await load('dates.ts');
export const addMonths = dates['addMonths'] as (date: string, n: number) => string;
export const addDays = dates['addDays'] as (date: string, n: number) => string;
export const dateRefusal = dates['dateRefusal'] as (
  date: string,
  o: { today: string; birthDate: string; notBefore: string | null },
) => null | 'future' | 'beforeBirth' | 'beforeTest';

// ---- Made-up values ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

/** The reasons not linked of the test site (CIEL 127750 "Refusal of treatment by patient", 160034 "Died"). */
export const refused = ciel(127750);
export const died = ciel(160034);

/** The defaults of the two numbers, as the spec's settings table gives them. */
export const defaults = { retestIntervalMonths: 12, inconclusiveRetestDays: 14 };

let n = 0;
/** A saved test at a date and time (10:00 unless told), with no linkage answer unless given. */
export function test_(final: Final, date: string, time = '10:00', linkage: Linkage[] = []): Test {
  n += 1;
  return { id: `test-${String(n)}-${date}`, datetime: `${date}T${time}`, final, linkage };
}

/** A "Yes" linkage answer, dated, recorded at a time (09:00 on the linkage date unless told). */
export const yes = (date: string, recordedAt = `${date}T09:00`): Linkage => ({ linked: true, date, reason: null, recordedAt });
/** A "No" linkage answer, with a reason or none. */
export const no = (recordedAt: string, reason: string | null = null): Linkage => ({ linked: false, date: null, reason, recordedAt });

/** The status for these tests and enrolments, on a day (18 Dec 2026 unless told), with the defaults unless told. */
export function statusOf(
  tests: Test[],
  o: { enrolments?: Enrolment[]; today?: string; retestIntervalMonths?: number; inconclusiveRetestDays?: number } = {},
): Status {
  return testingStatus({
    tests,
    enrolments: o.enrolments ?? [],
    today: o.today ?? '2026-12-18',
    retestIntervalMonths: o.retestIntervalMonths ?? defaults.retestIntervalMonths,
    inconclusiveRetestDays: o.inconclusiveRetestDays ?? defaults.inconclusiveRetestDays,
  });
}

/** The spec's text, from this folder. */
export const specText = readFileSync(join(ownModuleDir, 'specs', 'hiv-testing-services.md'), 'utf8');
