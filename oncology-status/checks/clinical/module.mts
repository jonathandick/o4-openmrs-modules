// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by ONC_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported:
// enrolment.ts, status.ts, treatment.ts, performance.ts and forms.ts in src/clinical/, and the
// names they export there.
//
// The shapes below are the spec's (src/clinical/types.ts as the spec writes it), written out here
// in one place, so that if the builder's differ, the difference is in this file and is said in
// ../README.md.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['ONC_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- The shapes the spec gives (days `YYYY-MM-DD`, times `YYYY-MM-DDTHH:MM`, the clinic's clock) ----

export type Status = 'onTreatment' | 'followUp' | 'palliativeCare' | 'lostToFollowUp' | 'died';
export type Shown = Status | 'notRecorded';
export interface ProgrammeState {
  status: Status | null;
  start: string;
  end: string | null;
}
export interface Enrolment {
  id: string;
  enrolled: string;
  completed: string | null;
  states: ProgrammeState[];
}
export type Stage = 'I' | 'II' | 'III' | 'IV';
export interface DiagnosisRecord {
  id: string;
  at: string;
  diagnosisId: string;
  diagnosisName: string;
  diagnosed: string | null;
  stage: Stage | null;
  note: string | null;
  by: string | null;
}
export type Intent = 'curative' | 'palliative';
export interface PlanRecord {
  id: string;
  at: string;
  name: string | null;
  intent: Intent | null;
  cycles: number | null;
  lengthDays: number | null;
  by: string | null;
}
export type Outcome = 'given' | 'deferred';
export interface CycleRecord {
  id: string;
  at: string;
  outcome: Outcome | null;
  reasonId: string | null;
  reasonName: string | null;
  newDate: string | null;
  ecog: number | null;
  note: string | null;
  by: string | null;
}
export interface EcogRecord {
  at: string;
  value: number;
}
export type DueState = 'notYetDue' | 'due' | 'overdue';
export interface Next {
  number: number;
  due: string | null;
  dueState: DueState | null;
  daysLate: number | null;
  deferral: CycleRecord | null;
}
export interface CourseRow {
  record: CycleRecord;
  day: string;
  number: number | null;
}
export interface Course {
  rows: CourseRow[];
  given: number;
  planned: number;
  last: string | null;
  complete: boolean;
  moreThanPlanned: boolean;
  next: Next | null;
}
export type Reason = 'required' | 'future' | 'tooLong' | 'range' | 'beforeCurrent' | 'beforePlan' | 'beforeLast' | 'notAfter';
export interface Refusal {
  field: string;
  reason: Reason;
}
export interface WorkedOut {
  rule: 'L1' | 'L2';
  from: string;
  days: number;
}
export interface PatientStatus {
  status: Shown;
  since: string | null;
  workedOut: WorkedOut | null;
  recorded: Status | null;
}
export interface Offers {
  diagnosis: boolean;
  plan: boolean;
  cycle: boolean;
  status: boolean;
}

// ---- enrolment.ts (E1 to E3, S2) ----

const enrolment = await load('enrolment.ts');
export const currentEnrolment = enrolment['currentEnrolment'] as (
  enrolments: Enrolment[],
  today: string,
) => { enrolment: Enrolment; active: boolean } | null;
export const recordedState = enrolment['recordedState'] as (states: ProgrammeState[], today: string) => ProgrammeState | null;

// ---- treatment.ts (D1 to D3, T1 to T7) ----

const treatment = await load('treatment.ts');
/**
 * `GRACE_DAYS`, "one line: `{ rule: 'T7', days: 3 }`". Read as that object, or as a list holding
 * that one line (the spec's other tables are lists of lines); see ../README.md.
 */
export const GRACE_DAYS_RAW = treatment['GRACE_DAYS'] as unknown;
export const graceLine = (): { rule: string; days: number } =>
  (Array.isArray(GRACE_DAYS_RAW) ? (GRACE_DAYS_RAW as unknown[])[0] : GRACE_DAYS_RAW) as { rule: string; days: number };
export const currentDiagnosis = treatment['currentDiagnosis'] as (records: DiagnosisRecord[]) => DiagnosisRecord | null;
export const currentPlan = treatment['currentPlan'] as (records: PlanRecord[]) => PlanRecord | null;
export const course = treatment['course'] as (a: { plan: PlanRecord | null; cycles: CycleRecord[]; today: string }) => Course;
export const dueState = treatment['dueState'] as (due: string, today: string) => { dueState: DueState; daysLate: number | null };

// ---- performance.ts (P1, P2) ----

const performance = await load('performance.ts');
export const ECOG_GRADES = performance['ECOG_GRADES'] as { rule: string; grade: number; words: string }[];
export const latestEcog = performance['latestEcog'] as (records: EcogRecord[]) => EcogRecord | null;

// ---- status.ts (S3 to S5, L1, L2, T8) ----

const status = await load('status.ts');
export const LOST_TO_FOLLOW_UP = status['LOST_TO_FOLLOW_UP'] as { rule: string; days: number }[];
export const patientStatus = status['patientStatus'] as (a: {
  recorded: ProgrammeState | null;
  enrolled: string;
  dead: boolean;
  deathDate: string | null;
  next: Next | null;
  lastContact: string | null;
  today: string;
}) => PatientStatus;
export const showNext = status['showNext'] as (a: { recorded: Status | null; status: Shown }) => boolean;

// ---- forms.ts (F1 to F6) ----

const forms = await load('forms.ts');
/** `recorded` is read as the recorded status (`Status | null`), as `showNext` takes it; see ../README.md. */
export const offers = forms['offers'] as (a: {
  active: boolean;
  status: Shown;
  recorded: Status | null;
  plan: PlanRecord | null;
  course: Course;
}) => Offers;
export const recordTime = forms['recordTime'] as (day: string, now: string) => string;
export const diagnosisRefusals = forms['diagnosisRefusals'] as (a: {
  diagnosis: string | null;
  diagnosed: string | null;
  note: string | null;
  today: string;
}) => Refusal[];
export const planRefusals = forms['planRefusals'] as (a: {
  name: string | null;
  intent: Intent | null;
  cycles: string | null;
  length: string | null;
  date: string | null;
  current: PlanRecord | null;
  today: string;
}) => Refusal[];
export const cycleRefusals = forms['cycleRefusals'] as (a: {
  outcome: Outcome | null;
  date: string | null;
  reason: string | null;
  newDate: string | null;
  note: string | null;
  otherReason: string;
  plan: PlanRecord;
  last: string | null;
  today: string;
}) => Refusal[];
export const statusRefusals = forms['statusRefusals'] as (a: {
  status: Status | null;
  date: string | null;
  recorded: ProgrammeState | null;
  today: string;
}) => Refusal[];

// ---- Made-up values ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');
/** CIEL 5622 "Other", the test site's `concepts.otherReason`. */
export const other = ciel(5622);
export const neutropaenia = ciel(133069);
export const medicationsUnavailable = ciel(1754);

/** "Today" and "now" of the spec's scenarios: Friday 18 Dec 2026, 10:00. */
export const today = '2026-12-18';
export const now = '2026-12-18T10:00';

/** A day `n` days after (or before) another. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** An enrolment state. */
export const st = (status: Status | null, start: string, end: string | null = null): ProgrammeState => ({ status, start, end });

let n = 0;
const nextId = (what: string): string => {
  n += 1;
  return `${what}-${String(n)}`;
};

/** A diagnosis record: cervix, diagnosed 2 Sep 2026, Stage II, unless told. */
export function dx(at: string, x: Partial<DiagnosisRecord> = {}): DiagnosisRecord {
  return {
    id: x.id ?? nextId('diagnosis'),
    at,
    diagnosisId: x.diagnosisId ?? ciel(116023),
    diagnosisName: x.diagnosisName ?? 'Malignant neoplasm of cervix uteri',
    diagnosed: x.diagnosed === undefined ? '2026-09-02' : x.diagnosed,
    stage: x.stage === undefined ? 'II' : x.stage,
    note: x.note === undefined ? null : x.note,
    by: x.by === undefined ? 'Madeup Oncclinician' : x.by,
  };
}

/** A plan record: "Made-up plan A", curative, 6 cycles of 21 days, unless told. */
export function plan(at: string, x: Partial<PlanRecord> = {}): PlanRecord {
  return {
    id: x.id ?? nextId('plan'),
    at,
    name: x.name === undefined ? 'Made-up plan A' : x.name,
    intent: x.intent === undefined ? 'curative' : x.intent,
    cycles: x.cycles === undefined ? 6 : x.cycles,
    lengthDays: x.lengthDays === undefined ? 21 : x.lengthDays,
    by: x.by === undefined ? 'Madeup Oncclinician' : x.by,
  };
}

/** A cycle given at a time (10:00 when only a day is given). */
export function given(at: string, x: Partial<CycleRecord> = {}): CycleRecord {
  return {
    id: x.id ?? nextId('cycle'),
    at: at.length === 10 ? `${at}T10:00` : at,
    outcome: x.outcome === undefined ? 'given' : x.outcome,
    reasonId: x.reasonId ?? null,
    reasonName: x.reasonName ?? null,
    newDate: x.newDate ?? null,
    ecog: x.ecog ?? null,
    note: x.note ?? null,
    by: x.by === undefined ? 'Madeup Oncclinician' : x.by,
  };
}

/** A cycle deferred at a time (10:00 when only a day is given), to a new date, for a reason (neutropaenia unless told). */
export function deferred(at: string, newDate: string | null, x: Partial<CycleRecord> = {}): CycleRecord {
  return given(at, {
    outcome: 'deferred',
    reasonId: neutropaenia,
    reasonName: 'Neutropaenia',
    newDate,
    ...x,
  });
}

/** Scenario 7's plan and cycles: plan 1 Oct (6 × 21 days); given 1 Oct, 22 Oct, 12 Nov; deferred 3 Dec to 10 Dec; given 10 Dec with ECOG 1. */
export function scenario7(): { plan: PlanRecord; cycles: CycleRecord[] } {
  return {
    plan: plan('2026-10-01T09:00'),
    cycles: [
      given('2026-10-01'),
      given('2026-10-22'),
      given('2026-11-12'),
      deferred('2026-12-03', '2026-12-10'),
      given('2026-12-10', { ecog: 1 }),
    ],
  };
}

/** Scenario 8's first case: plan 1 Oct (6 × 21 days); given 1 Oct, 22 Oct and 23 Nov. */
export function scenario8(): { plan: PlanRecord; cycles: CycleRecord[] } {
  return { plan: plan('2026-10-01T09:00'), cycles: [given('2026-10-01'), given('2026-10-22'), given('2026-11-23')] };
}

/** The course of a plan and its cycles, today unless told. */
export const courseOf = (p: PlanRecord | null, cycles: CycleRecord[], day = today): Course => course({ plan: p, cycles, today: day });

/** Refusals sorted by field then reason, so that their order in the list is not fixed. */
export const sorted = (rs: Refusal[]): Refusal[] =>
  rs.map((r) => ({ field: r.field, reason: r.reason })).sort((a, b) => `${a.field} ${a.reason}`.localeCompare(`${b.field} ${b.reason}`));
/** A refusal. */
export const refusal = (field: string, reason: Reason): Refusal => ({ field, reason });
