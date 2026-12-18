// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by HCP_MODULE_DIR, or this module's own folder when it is not
// set. Only what "Interface names" of the spec names is imported: viral-load.ts and regimen.ts in
// src/clinical/, and the names they export there.
//
// The spec names the functions but not every shape they take. The shapes below are the checks'
// own reading, listed in ../README.md ("Shapes the checks fix"). They are all made here, in one
// place, so that if the builder's differ, the difference is in this file and is said.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['HCP_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

/** A reading, as the page's `data-reading` names it. */
export type Reading = 'undetectable' | 'suppressed' | 'notSuppressed' | 'unread';

/**
 * A viral load result: an observation of `concepts.viralLoad` (a number) or of
 * `concepts.viralLoadQualitative` (a coded answer), with its date and time on the clinic's calendar.
 */
export interface Result {
  obsDatetime: string; // YYYY-MM-DDTHH:MM
  value: number | { uuid: string; display: string };
  /** Given to `nextViralLoadDue`, which takes no settings and so cannot read a coded result itself. */
  reading?: Reading;
}

export interface Order {
  uuid: string;
  concept: { uuid: string; display?: string };
  dateActivated: string; // YYYY-MM-DD
}

export interface ArvLine {
  concept: string;
  since: string; // YYYY-MM-DD
}

const vl = await load('viral-load.ts');
const regimen = await load('regimen.ts');

export const VL_RULES = vl['VL_RULES'] as unknown;
export const readViralLoad = vl['readViralLoad'] as (result: Result, settings: Settings) => Reading;
export const latestResult = vl['latestResult'] as (results: Result[]) => Result | null | undefined;
export const nextViralLoadDue = vl['nextViralLoadDue'] as (a: {
  enrolled: boolean;
  artStartDate: string | null | undefined;
  results: Result[];
}) => { due?: string; reason?: 'notEnrolled' | 'noArtStart' };
export const isOverdue = vl['isOverdue'] as (due: string, today: string) => boolean;
export const currentArvs = regimen['currentArvs'] as (activeOrders: Order[], arvConceptIds: string[]) => ArvLine[];

// ---- Made-up concepts and settings ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

/** The module's settings as the test site's file gives them (the parts the rules read). */
export interface Settings {
  programUuid: string;
  concepts: Record<string, string>;
  discontinuationReasons: string[];
  appointmentServices: string[];
}
export const settings: Settings = {
  programUuid: '64f950e6-1b07-4ac0-8e7e-f3e148f3463f',
  concepts: {
    hivDiagnosisDate: ciel(160554),
    artStartDate: ciel(159599),
    whoStage: ciel(5356),
    cd4Count: ciel(5497),
    viralLoad: ciel(856),
    viralLoadQualitative: ciel(1305),
    viralLoadNotDetected: ciel(1302),
    viralLoadBeyondDetectableLimit: ciel(1306),
    antiretroviralDrugs: ciel(1085),
    returnVisitDate: ciel(5096),
  },
  discontinuationReasons: [ciel(160034), ciel(159492), ciel(5622), ciel(1067)],
  appointmentServices: [],
};

export const coded = {
  notDetected: { uuid: ciel(1302), display: 'Not detected' },
  beyondDetectableLimit: { uuid: ciel(1306), display: 'Beyond detectable limit' },
  detected: { uuid: ciel(1301), display: 'Detected' },
  poorSample: { uuid: ciel(1304), display: 'Poor sample quality' },
  other: { uuid: '0f1d7b0e-5c4a-4e0b-9d3e-3a1c2b4d5e6f', display: 'Not on the list' },
};

/** A result on a date (09:00 unless a time is given), with its reading for `nextViralLoadDue`. */
export function result(date: string, value: Result['value'], time = '09:00'): Result {
  return { obsDatetime: `${date}T${time}`, value, reading: readOf(value) };
}

/** The reading the spec's rules V1 give, written here from the spec, for the results above. */
function readOf(value: Result['value']): Reading {
  if (typeof value === 'number') return value > 1000 ? 'notSuppressed' : 'suppressed';
  if (value.uuid === coded.notDetected.uuid || value.uuid === coded.beyondDetectableLimit.uuid) return 'undetectable';
  return 'unread';
}

/** The spec's text, from this folder. */
export const specText = readFileSync(join(ownModuleDir, 'specs', 'hiv-care-panel.md'), 'utf8');
