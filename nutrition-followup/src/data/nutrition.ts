// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (encounters and their observations) and hands the
// screens plain values under the module's own names. Nothing is ever changed or voided: the only
// writes are a new admission, a new visit and a new discharge (one encounter each). Nothing here
// is mocked: everything is read from the standard backend.
import { callBackend } from '@o4/backend';
import type { Oedema } from '../clinical/classification.ts';
import type { NutritionRecord, Outcome, RecordKind } from '../clinical/episodes.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

/** A moment as a day on the clinic's calendar, which is the browser's. */
const localDay = (d: Date) => `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The same moment as `YYYY-MM-DDTHH:MM` on the clinic's calendar. */
const minute = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 16) : `${localDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** A moment written with the clinic's (the browser's) offset, for sending to the backend. */
function withOffset(d: Date): string {
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${ms}${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

interface Page<T> {
  results: T[];
}
interface Ref {
  uuid: string;
  display?: string;
}
const isRef = (v: unknown): v is Ref => typeof v === 'object' && v !== null && 'uuid' in v;

interface RawObs {
  uuid: string;
  concept: { uuid: string };
  value: unknown;
  obsDatetime: string;
}
interface RawEncounter {
  uuid: string;
  encounterDatetime: string;
  obs: RawObs[];
}

async function readType(patientUuid: string, encounterTypeUuid: string): Promise<RawEncounter[]> {
  const page = await callBackend<Page<RawEncounter>>(
    `${REST}/encounter?patient=${enc(patientUuid)}&encounterType=${enc(encounterTypeUuid)}&limit=100&v=custom:(uuid,encounterDatetime,encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime))`,
  );
  return page.results;
}

function toRecord(kind: RecordKind, e: RawEncounter, settings: Settings): NutritionRecord {
  const c = settings.concepts;
  const first = (concept: string) => e.obs.find((o) => o.concept.uuid === concept)?.value;
  const num = (concept: string) => {
    const v = first(concept);
    return typeof v === 'number' ? v : null;
  };
  const ref = (concept: string) => {
    const v = first(concept);
    return isRef(v) ? v.uuid : null;
  };
  const muac = num(c.muac);
  const grade = ref(c.oedemaGrade);
  const answer = ref(c.oedema);
  let oedema: Oedema | null = null;
  if (grade === c.oedemaPlus1) oedema = 'plus1';
  else if (grade === c.oedemaPlus2) oedema = 'plus2';
  else if (grade === c.oedemaPlus3) oedema = 'plus3';
  else if (answer === c.no) oedema = 'none';
  const outcomes: Array<[string, Outcome]> = [
    [c.cured, 'cured'],
    [c.defaulted, 'defaulted'],
    [c.transferred, 'transferred'],
    [c.nonResponder, 'nonResponder'],
    [c.died, 'died'],
  ];
  const outcomeUuid = ref(c.outcome);
  return {
    id: e.uuid,
    kind,
    datetime: minute(e.encounterDatetime),
    weightKg: num(c.weight),
    heightCm: num(c.height),
    // The concept is in cm; the module works in whole millimetres.
    muacMm: muac === null ? null : Math.round(muac * 10),
    oedema,
    sachets: num(c.rutfSachets),
    outcome: outcomes.find(([uuid]) => uuid === outcomeUuid)?.[1] ?? null,
  };
}

/**
 * Every admission, visit and discharge of the patient, in no particular order (the clinical
 * folder sorts them, rule E1). One call for each type: the backend does not take two in one.
 */
export async function readRecords(patientUuid: string, settings: Settings): Promise<NutritionRecord[]> {
  const [admissions, visits, discharges] = await Promise.all([
    readType(patientUuid, settings.admissionEncounterTypeUuid),
    readType(patientUuid, settings.followUpEncounterTypeUuid),
    readType(patientUuid, settings.dischargeEncounterTypeUuid),
  ]);
  return [
    ...admissions.map((e) => toRecord('admission', e, settings)),
    ...visits.map((e) => toRecord('followUp', e, settings)),
    ...discharges.map((e) => toRecord('discharge', e, settings)),
  ];
}

/** The patient's birth date, `YYYY-MM-DD`; `null` when the backend has none. */
export async function readBirthDate(patientUuid: string): Promise<string | null> {
  const p = await callBackend<{ person?: { birthdate?: string | null } }>(
    `${REST}/patient/${enc(patientUuid)}?v=custom:(person:(birthdate))`,
  );
  return p.person?.birthdate ? p.person.birthdate.slice(0, 10) : null;
}

export interface Context {
  patientUuid: string;
  locationUuid: string;
  providerUuid: string | undefined;
  /** The date chosen, `YYYY-MM-DD`. */
  date: string;
  /** Today on the clinic's calendar: a record dated today is saved at the current time. */
  today: string;
  /** The latest record of the patient, `YYYY-MM-DDTHH:MM`: a new one is saved at least a minute after it (rule E1). */
  latestRecord: string | null;
}

/** The moment to save: now for today, 12:00 for another day, and never earlier than a minute after the latest record. */
function savedAt({ date, today, latestRecord }: Context): Date {
  let when: Date;
  if (date === today) {
    when = new Date();
  } else {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number];
    when = new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  if (latestRecord !== null) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(latestRecord);
    if (m !== null) {
      const floor = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]) + 1, 0, 0);
      if (when.getTime() < floor.getTime()) when = floor;
    }
  }
  return when;
}

type Obs = { concept: string; value: string | number; obsDatetime: string };

async function saveEncounter(context: Context, encounterType: string, build: (at: string) => Obs[], settings: Settings) {
  const at = withOffset(savedAt(context));
  await callBackend(`${REST}/encounter`, {
    method: 'POST',
    body: {
      patient: context.patientUuid,
      encounterType,
      encounterDatetime: at,
      location: context.locationUuid,
      ...(context.providerUuid
        ? { encounterProviders: [{ provider: context.providerUuid, encounterRole: settings.encounterRoleUuid }] }
        : {}),
      obs: build(at),
    },
  });
}

/** The observations of an oedema grade: the answer, and its grade only when there is oedema. */
function oedemaObs(oedema: Oedema, settings: Settings, at: string): Obs[] {
  const c = settings.concepts;
  const o = (concept: string, value: string | number): Obs => ({ concept, value, obsDatetime: at });
  if (oedema === 'none') return [o(c.oedema, c.no)];
  const grade = { plus1: c.oedemaPlus1, plus2: c.oedemaPlus2, plus3: c.oedemaPlus3 }[oedema];
  return [o(c.oedema, c.yes), o(c.oedemaGrade, grade)];
}

export interface AdmissionToSave {
  weightKg: number;
  heightCm: number;
  muacMm: number;
  oedema: Oedema;
  sachets: number;
}

/** Saves an admission. Only a child the admission table admits (K4) is ever handed here: the appetite test is passed and there are no complications. */
export async function saveAdmission(context: Context, input: AdmissionToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(
    context,
    settings.admissionEncounterTypeUuid,
    (at) => {
      const o = (concept: string, value: string | number): Obs => ({ concept, value, obsDatetime: at });
      return [
        o(c.weight, input.weightKg),
        o(c.height, input.heightCm),
        // The concept is in cm.
        o(c.muac, input.muacMm / 10),
        ...oedemaObs(input.oedema, settings, at),
        o(c.appetiteTest, c.yes),
        o(c.complications, c.no),
        o(c.rutfSachets, input.sachets),
      ];
    },
    settings,
  );
}

export interface VisitToSave {
  weightKg: number;
  muacMm: number;
  oedema: Oedema;
  sachets: number;
}

export async function saveVisit(context: Context, input: VisitToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(
    context,
    settings.followUpEncounterTypeUuid,
    (at) => {
      const o = (concept: string, value: string | number): Obs => ({ concept, value, obsDatetime: at });
      return [o(c.weight, input.weightKg), o(c.muac, input.muacMm / 10), ...oedemaObs(input.oedema, settings, at), o(c.rutfSachets, input.sachets)];
    },
    settings,
  );
}

export async function saveDischarge(context: Context, outcome: Outcome, settings: Settings): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(
    context,
    settings.dischargeEncounterTypeUuid,
    (at) => [{ concept: c.outcome, value: c[outcome], obsDatetime: at }],
    settings,
  );
}
