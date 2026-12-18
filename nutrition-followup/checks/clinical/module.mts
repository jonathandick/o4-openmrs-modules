// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by NUT_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported:
// classification.ts, growth.ts, episodes.ts, dates.ts and measurements.ts in src/clinical/, and
// the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's
// differ, the difference is in this file and is said in ../README.md.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['NUT_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- Shared shapes ----

export type Oedema = 'none' | 'plus1' | 'plus2' | 'plus3';
export type Outcome = 'cured' | 'defaulted' | 'transferred' | 'nonResponder' | 'died';

// ---- classification.ts ----

export type Classification = 'sam' | 'mam' | 'notMalnourished';
export type Care = 'outpatient' | 'inpatient';
export type KRule = 'K0' | 'K1' | 'K2' | 'K3' | 'K4' | 'K5' | 'K6';

export interface AdmissionLine {
  rule: KRule;
  when: string;
  classification: Classification;
  care: Care | null;
  admit: boolean;
}
export interface Classified {
  rule: KRule;
  classification: Classification | null;
  care: Care | null;
  admit: boolean;
  criteria: ('muac' | 'oedema')[];
  ask: ('appetite' | 'complications')[];
}

const classification = await load('classification.ts');
export const ADMISSION_TABLE = classification['ADMISSION_TABLE'] as AdmissionLine[];
export const classify = classification['classify'] as (a: {
  muacMm: number | null;
  oedema: Oedema | null;
  appetite: 'passed' | 'failed' | null;
  complications: boolean | null;
}) => Classified;

// ---- growth.ts ----

const growth = await load('growth.ts');
export const weightChange = growth['weightChange'] as (weightKg: number, previousKg: number | null) => number | null;
export const averageGain = growth['averageGain'] as (a: {
  weightKg: number;
  date: string;
  admissionKg: number;
  admissionDate: string;
}) => number | null;
export const suggestedSachets = growth['suggestedSachets'] as (a: {
  weightKg: number;
  kcalPerKgPerDay: number;
  kcalPerSachet: number;
  days: number;
}) => number;

// ---- episodes.ts ----

export interface Rec {
  id: string;
  kind: 'admission' | 'followUp' | 'discharge';
  datetime: string; // YYYY-MM-DDTHH:MM
  weightKg: number | null;
  heightCm: number | null;
  muacMm: number | null;
  oedema: Oedema | null;
  sachets: number | null;
  outcome: Outcome | null;
}
export interface Episode {
  admission: Rec;
  visits: Rec[]; // newest first
  discharge: Rec | null;
  outcome: Outcome | 'notRecorded' | null;
}
export type Flag =
  | { flag: 'weightLoss'; dates: [string, string] }
  | { flag: 'severeOedema'; date: string }
  | { flag: 'missedVisit'; days: number }
  | { flag: 'slowResponse'; weeks: number };
export type Status =
  | { status: 'notEnrolled' }
  | {
      status: 'inProgramme';
      admittedOn: string;
      week: number;
      nextVisit: string;
      overdue: boolean;
      curedMet: boolean;
      flags: Flag[];
    }
  | { status: 'discharged'; admittedOn: string; dischargedOn: string; outcome: Outcome | 'notRecorded'; weeks: number };
export interface StatusSettings {
  visitIntervalDays: number;
  missedVisitDays: number;
  nonResponseWeeks: number;
}
export interface Worked {
  episodes: Episode[];
  outside: Rec[];
  status: Status;
}

const episodes = await load('episodes.ts');
export const nutritionStatus = episodes['nutritionStatus'] as (a: { records: Rec[]; today: string; settings: StatusSettings }) => Worked;
export const curedCriteria = episodes['curedCriteria'] as (episode: Episode) => { met: boolean; dates: string[] };

// ---- dates.ts ----

export type DateReason = 'future' | 'beforeBirth' | 'outsideAge' | 'notAfterLast' | 'beforeLast';
const dates = await load('dates.ts');
export const ageInMonths = dates['ageInMonths'] as (birthDate: string, date: string) => number;
export const addDays = dates['addDays'] as (date: string, n: number) => string;
export const daysBetween = dates['daysBetween'] as (from: string, to: string) => number;
export const dateRefusal = dates['dateRefusal'] as (
  date: string,
  o: {
    form: 'admit' | 'visit' | 'discharge';
    today: string;
    birthDate: string;
    latestMeasurement: string | null;
    latestDischarge: string | null;
  },
) => DateReason | null;

// ---- measurements.ts ----

const measurements = await load('measurements.ts');
export const measurementRefusal = measurements['measurementRefusal'] as (
  field: 'weight' | 'height' | 'muac' | 'sachets',
  value: number,
) => 'range' | 'precision' | null;

// ---- Made-up records ----

/** The defaults of the three numbers the status uses, as the spec's settings table gives them. */
export const defaults: StatusSettings = { visitIntervalDays: 7, missedVisitDays: 14, nonResponseWeeks: 16 };
/** The defaults of the ration (C7) and the visit interval (C8). */
export const ration = { kcalPerKgPerDay: 200, kcalPerSachet: 500, days: 7 };

let n = 0;
const id = (kind: string, date: string): string => {
  n += 1;
  return `${kind}-${String(n)}-${date}`;
};

/** An admission on a day (10:00 unless told): weight kg, MUAC mm, oedema none unless told. */
export function adm(
  date: string,
  weightKg: number,
  muacMm: number,
  o: { oedema?: Oedema; time?: string; heightCm?: number; sachets?: number } = {},
): Rec {
  return {
    id: id('adm', date),
    kind: 'admission',
    datetime: `${date}T${o.time ?? '10:00'}`,
    weightKg,
    heightCm: o.heightCm ?? 76.0,
    muacMm,
    oedema: o.oedema ?? 'none',
    sachets: o.sachets ?? 20,
    outcome: null,
  };
}

/** A weekly visit on a day (10:00 unless told). */
export function visit(date: string, weightKg: number, muacMm: number, o: { oedema?: Oedema; time?: string; sachets?: number } = {}): Rec {
  return {
    id: id('fu', date),
    kind: 'followUp',
    datetime: `${date}T${o.time ?? '10:00'}`,
    weightKg,
    heightCm: null,
    muacMm,
    oedema: o.oedema ?? 'none',
    sachets: o.sachets ?? 20,
    outcome: null,
  };
}

/** A discharge on a day (10:00 unless told) with an outcome. */
export function dis(date: string, outcome: Outcome, o: { time?: string } = {}): Rec {
  return {
    id: id('dis', date),
    kind: 'discharge',
    datetime: `${date}T${o.time ?? '10:00'}`,
    weightKg: null,
    heightCm: null,
    muacMm: null,
    oedema: null,
    sachets: null,
    outcome,
  };
}

/** The spec's "standard history": admitted 20 Nov 2026, visits 27 Nov, 4 Dec and 11 Dec. */
export function standardHistory(): Rec[] {
  return [
    adm('2026-11-20', 7.1, 108, { heightCm: 76.0, sachets: 20 }),
    visit('2026-11-27', 7.3, 110, { sachets: 21 }),
    visit('2026-12-04', 7.6, 114, { sachets: 22 }),
    visit('2026-12-11', 7.9, 118, { sachets: 23 }),
  ];
}

/** What the rules make of these records on a day (18 Dec 2026 unless told), with the defaults unless told. */
export function work(records: Rec[], o: { today?: string; settings?: Partial<StatusSettings> } = {}): Worked {
  return nutritionStatus({ records, today: o.today ?? '2026-12-18', settings: { ...defaults, ...o.settings } });
}

/** The status alone. */
export const statusOf = (records: Rec[], o: { today?: string; settings?: Partial<StatusSettings> } = {}): Status => work(records, o).status;

/** The flags of a status in the programme (fails the test if it is not in the programme). */
export function flagsOf(s: Status): Flag[] {
  if (s.status !== 'inProgramme') throw new Error(`expected inProgramme, got ${s.status}`);
  return s.flags;
}

/** The ids of records, to compare lists. */
export const ids = (rs: Rec[]): string[] => rs.map((r) => r.id);

/** A list sorted, to compare where the spec does not fix an order. */
export const sorted = <T,>(xs: readonly T[]): T[] => [...xs].sort();

/** Shuffles a list (a fixed rotation and reversal, so a run is repeatable). */
export const shuffled = <T,>(xs: readonly T[]): T[] => {
  const r = [...xs].reverse();
  return [...r.slice(1), ...r.slice(0, 1)];
};

/** The spec's text, from this folder. */
export const specText = readFileSync(join(ownModuleDir, 'specs', 'nutrition-followup.md'), 'utf8');
