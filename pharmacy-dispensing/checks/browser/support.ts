// What the browser scenarios share: the site and the backend, the module's settings, the made-up
// patients, their encounters, drug orders, dispensing events and allergies, reading back what was
// saved, failures made in the browser, and the steps on the two pages. Every name used on the page is
// from "The interface a checks session needs" of the spec, except those listed in ../README.md
// ("Shapes the checks fix"). Laid out as the other modules' checks are; nothing is imported across
// modules.
//
// Nothing is mocked: the pages read and save to the Docker test backend (FHIR MedicationRequest and
// MedicationDispense). The backend is reached here through Playwright's request context, as the
// admin, to make the made-up patients, encounters, orders, events and allergies a scenario starts
// from, and to read back what was saved, as `try-backend.sh` does. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type APIResponse, type Locator, type Page, type Route } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['PD_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/pharmacy-dispensing';
/** The login location the check chooses (the scenarios read it back from the session). */
export const loginLocation = process.env['PD_LOGIN_LOCATION'] ?? 'Outpatient Clinic';
export const pagePath = 'pharmacy-dispensing';
export const chartPath = 'dispensing';

// ---- The test backend's own (CIEL concepts, as `try-backend.sh` names them) ----

export const CIEL = {
  tablet: '1513AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  oral: '160240AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  days: '1072AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  box: '162396AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  amoxicillin: '71160AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  azithromycin: '71780AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  penicillins: '162297AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  severe: '1500AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  rash: '512AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
};
const ENCOUNTER_ROLE_UNKNOWN = 'a0b03050-c99b-11e0-9572-0800200c9a66';
/** The drug of the concept Azithromycin that `try-backend.sh` dispenses (T43), when none is named "Azithromycin". */
const AZITHROMYCIN_DRUG = 'dd87f758-a49b-44ac-841b-16b61c176244';
export const FULFILLER_EXT = 'http://fhir.openmrs.org/ext/medicationrequest/fulfillerstatus';

export type DrugName = 'Amoxicillin 500mg' | 'Amoxycilline Co 500mg' | 'Acetaminophen 325 mg' | 'Advil 400mg' | 'Albendazole Co 400mg';

// ---- The clock ----

/**
 * The browser's zone. Not UTC (the backend writes times `+00:00`), so a time or a day shown in UTC by
 * mistake is caught; no summer time. The clock itself is not fixed.
 */
export const timezoneId = 'Africa/Nairobi';
const offsetMinutes = 180;

/** A moment as `YYYY-MM-DDTHH:MM` on the browser's clock. */
export function inZone(ms: number): string {
  return new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 16);
}
/** Today's date on the browser's clock. */
export const today = (): string => inZone(Date.now()).slice(0, 10);
/** A date-time the backend gave (text with an offset) as a moment. */
export const moment = (v: string): number => Date.parse(v.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
/** A moment written for FHIR: `YYYY-MM-DDTHH:MM:SS+00:00`. */
export const fhirTime = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}+00:00`;
/** D1: the date `days` days before `date`, on the calendar (the checks' own). */
export function daysBefore(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A date as the spec shows it, "Tue 22 Sep 2026", as a pattern (the day with or without a leading 0). */
export function dateWords(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]!}\\s*0?${String(d.getUTCDate())}\\s*${MONTHS[d.getUTCMonth()]!}\\s*${String(d.getUTCFullYear())}`;
}

// ---- The module's settings ----

export interface Settings {
  expiryDays: number;
  pauseReasonSetUuid: string;
  declineReasonSetUuid: string;
  substitutionTypeSetUuid: string;
  substitutionReasonSetUuid: string;
}
export const defaultSettings: Settings = {
  expiryDays: 90,
  pauseReasonSetUuid: '2462a9d7-61fb-4bf5-9359-aedecb8d03cb',
  declineReasonSetUuid: '2462a9d7-61fb-4bf5-9359-aedecb8d03cb',
  substitutionTypeSetUuid: 'b9c5bca0-d026-4245-a4d2-e4c0a8999082',
  substitutionReasonSetUuid: '2de6e1be-f2dd-4ba0-9516-8a611aa2af9b',
};
/** PD_SETTINGS, else the module's own `pharmacy-dispensing/test-backend/site-settings.json`, found from the folder run in, upwards. */
function settingsFile(): string | null {
  if (process.env['PD_SETTINGS']) return process.env['PD_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    for (const f of [join(dir, 'pharmacy-dispensing', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (f.includes('pharmacy-dispensing') && existsSync(f)) return f;
    }
    if (dirname(dir) === dir) return null;
  }
}
let cachedSettings: Settings | undefined;
/** The module's settings from its site settings file, keyed by the module's name, when it is there; else the spec's defaults. */
export function settings(): Settings {
  if (cachedSettings) return cachedSettings;
  const file = settingsFile();
  const all = file ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
  cachedSettings = { ...defaultSettings, ...((all[moduleName] ?? {}) as Partial<Settings>) };
  return cachedSettings;
}

// ---- The backend, for set-up and for reading what was saved ----

async function backend(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
}
async function json<T>(r: APIResponse, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : {}) as T;
}
async function call<T>(method: 'GET' | 'POST' | 'PATCH', path: string, data?: unknown, contentType = 'application/json'): Promise<T> {
  const api = await backend();
  try {
    const r = await api.fetch(path, {
      method,
      ...(data === undefined ? {} : { data: JSON.stringify(data), headers: { 'Content-Type': contentType } }),
    });
    return await json<T>(r, `${method} ${path}`);
  } finally {
    await api.dispose();
  }
}
/** A GET through REST (`/ws/rest/v1/`), as the admin. */
export const get = <T>(path: string): Promise<T> => call<T>('GET', `rest/v1/${path}`);
/** A POST through REST, as the admin. */
export const post = <T>(path: string, data: unknown): Promise<T> => call<T>('POST', `rest/v1/${path}`, data);
/** A GET through FHIR (`/ws/fhir2/R4/`), as the admin. */
export const fhirGet = <T>(path: string): Promise<T> => call<T>('GET', `fhir2/R4/${path}`);
/** A POST through FHIR, as the module's data folder sends it (`application/fhir+json`). */
export const fhirPost = <T>(path: string, data: unknown): Promise<T> => call<T>('POST', `fhir2/R4/${path}`, data, 'application/fhir+json');

type Uuid = { uuid: string };
type Named = Uuid & { display: string };
type Results<T> = { results: T[] };
export interface Bundle<R> {
  total?: number;
  entry?: { resource: R }[];
  link?: { relation: string; url: string }[];
}
/** Every resource of a FHIR search, following its `next` links. */
export async function fhirSearch<R>(path: string): Promise<R[]> {
  const out: R[] = [];
  let next: string | null = path;
  while (next) {
    const b: Bundle<R> = await fhirGet<Bundle<R>>(next);
    out.push(...(b.entry ?? []).map((e) => e.resource));
    const url = b.link?.find((l) => l.relation === 'next')?.url;
    next = url ? url.replace(/^.*\/ws\/fhir2\/R4\//, '') : null;
  }
  return out;
}

const cache = new Map<string, unknown>();
async function once<T>(key: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, await f());
  return cache.get(key) as T;
}
async function byDisplay(path: string, display: string): Promise<string> {
  return once(`${path} ${display}`, async () => {
    const found = (await get<Results<Named>>(path)).results.find((x) => x.display === display);
    if (!found) throw new Error(`no "${display}" in ${path}`);
    return found.uuid;
  });
}

/** The admin's provider (the orderer, and the performer of the events a check posts). */
const adminProvider = (): Promise<string> =>
  once('provider', async () => {
    const s = await get<{ currentProvider?: Uuid | null }>('session?v=custom:(currentProvider:(uuid))');
    if (!s.currentProvider?.uuid) throw new Error('the admin has no provider');
    return s.currentProvider.uuid;
  });
const thriceDaily = (): Promise<string> => byDisplay('orderfrequency?v=custom:(uuid,display)&limit=100', 'Thrice daily');
const loginLocationUuid = (): Promise<string> =>
  once('location', async () => {
    const l = (await get<Results<Named>>(`location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l.uuid;
  });

/** A drug of the test backend by its exact name (the first not retired), and its concept. */
export const drugNamed = (name: DrugName | string): Promise<{ uuid: string; name: string; concept: string }> =>
  once(`drug ${name}`, async () => {
    const rows = (await get<Results<Uuid & { name: string; retired?: boolean; concept: Uuid }>>(`drug?q=${encodeURIComponent(name)}&v=custom:(uuid,name,retired,concept:(uuid))&limit=100`)).results;
    const d = rows.find((r) => r.name === name && r.retired !== true);
    if (!d) throw new Error(`no drug "${name}" in the test backend`);
    return { uuid: d.uuid, name: d.name, concept: d.concept.uuid };
  });

/** A member of a concept set by its exact name (`GET /concept/<set>?v=custom:(setMembers:…)`). */
export const memberNamed = (setUuid: string, name: string): Promise<string> =>
  once(`member ${setUuid} ${name}`, async () => {
    const c = await get<{ setMembers: (Named & { retired?: boolean })[] }>(`concept/${setUuid}?v=custom:(setMembers:(uuid,display,retired))`);
    const m = c.setMembers.find((x) => x.display === name && x.retired !== true);
    if (!m) throw new Error(`no member "${name}" in the set ${setUuid}`);
    return m.uuid;
  });
export const REASON_CLARIFY = 'Prescription/request requires clarification';
export const REASON_UNAVAILABLE = 'Medications unavailable';
export const SUB_TYPE = 'Generic composition substitution';
export const SUB_REASON = 'Supplies not available';

/** A FHIR Medication as the module reads it (F1): uuid, name (the drugName extension, else code.text), active. */
export interface Med {
  uuid: string;
  name: string;
  active: boolean;
}
type Ext = { url: string; valueString?: string; extension?: Ext[] };
function drugNameOf(exts: Ext[] | undefined): string | undefined {
  for (const e of exts ?? []) {
    if (e.url.endsWith('#drugName') && e.valueString) return e.valueString;
    const inner = drugNameOf(e.extension);
    if (inner) return inner;
  }
  return undefined;
}
/** The Medications of a concept, as `listMedications` reads them. */
export async function medicationsOf(conceptUuid: string): Promise<Med[]> {
  const rs = await fhirSearch<{ id: string; status?: string; code?: { text?: string }; extension?: Ext[] }>(`Medication?code=${conceptUuid}&_count=100`);
  return rs.map((r) => ({ uuid: r.id, name: drugNameOf(r.extension) ?? r.code?.text ?? '', active: r.status === 'active' }));
}
/** F1 (the checks' own): the active ones and the ordered drug, by name ignoring letter case, then uuid. */
export function formulations(meds: Med[], orderedDrug: string | null): Med[] {
  const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return meds.filter((m) => m.active || m.uuid === orderedDrug).sort((a, b) => cmp(a.name.toLowerCase(), b.name.toLowerCase()) || cmp(a.uuid, b.uuid));
}
/** The drug of the concept Azithromycin a check dispenses: one named "Azithromycin", else T43's, else the first active. */
export const azithromycinDrug = (): Promise<Med> =>
  once('azithromycin', async () => {
    const ms = (await medicationsOf(CIEL.azithromycin)).filter((m) => m.active);
    const m = ms.find((x) => x.name === 'Azithromycin') ?? ms.find((x) => x.uuid === AZITHROMYCIN_DRUG) ?? ms[0];
    if (!m) throw new Error('no active Medication of the concept Azithromycin');
    return m;
  });

// ---- Made-up patients, encounters and orders ----

export interface Patient {
  uuid: string;
  name: string;
  family: string;
  identifier: string;
}
const letters = (n: number): string => Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

/**
 * A made-up patient through REST (as `try-backend.sh`): an OpenMRS ID from idgen, given name
 * `Madeup`, family name `Dispcheck` and six random letters, female, born 1 Jun 1975; with an active
 * "Facility Visit" at the login location started 11 minutes before now unless `visit` is false.
 */
export async function madeUpPatient(o: { visit?: boolean } = {}): Promise<Patient & { visitUuid: string | null }> {
  const idType = (await get<Results<Named>>('patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>('idgen/identifiersource?v=full')).results.find(
    (s) => s.identifierType.uuid === idType.uuid && s.retired !== true,
  );
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const location = await loginLocationUuid();
  const { identifier } = await post<{ identifier: string }>(`idgen/identifiersource/${source.uuid}/identifier`, {});
  const family = `Dispcheck${letters(6)}`;
  const patient = await post<Uuid>('patient', {
    person: { gender: 'F', birthdate: '1975-06-01', names: [{ givenName: 'Madeup', familyName: family }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location, preferred: true }],
  });
  let visitUuid: string | null = null;
  if (o.visit !== false) {
    const v = await post<Uuid>('visit', {
      patient: patient.uuid,
      visitType: await byDisplay('visittype?v=default', 'Facility Visit'),
      location,
      startDatetime: new Date(Date.now() - 11 * 60_000).toISOString(),
    });
    visitUuid = v.uuid;
  }
  return { uuid: patient.uuid, name: `Madeup ${family}`, family, identifier, visitUuid };
}

/** A "Facility Visit" of the patient at the login location, in the past (as T24). */
export async function pastVisit(p: Patient, startMs: number, stopMs: number): Promise<{ uuid: string }> {
  return post<Uuid>('visit', {
    patient: p.uuid,
    visitType: await byDisplay('visittype?v=default', 'Facility Visit'),
    location: await loginLocationUuid(),
    startDatetime: new Date(startMs).toISOString(),
    stopDatetime: new Date(stopMs).toISOString(),
  });
}

/** An "Order" encounter of the patient, by the admin's provider, `minutesAgo` before now; in a visit when given. */
export async function orderEncounter(p: Patient, minutesAgo: number, visitUuid: string | null): Promise<{ uuid: string; at: number }> {
  const at = Date.now() - minutesAgo * 60_000;
  const e = await post<Uuid>('encounter', {
    patient: p.uuid,
    encounterType: await byDisplay('encountertype?v=default', 'Order'),
    location: await loginLocationUuid(),
    ...(visitUuid ? { visit: visitUuid } : {}),
    encounterDatetime: new Date(at).toISOString(),
    encounterProviders: [{ provider: await adminProvider(), encounterRole: ENCOUNTER_ROLE_UNKNOWN }],
  });
  return { uuid: e.uuid, at };
}

export interface OrderSpec {
  drug?: DrugName;
  /** An order of this concept with no drug instead. */
  concept?: string;
  dose: number;
  duration: number;
  quantity: number;
  refills: number;
  /** `dateActivated`, when not now. */
  activatedAt?: number;
}
export interface MadeOrder {
  uuid: string;
  orderNumber: string;
  drug: { uuid: string; name: string; concept: string } | null;
}
/** A drug order through REST as `try-backend.sh`'s T1: outpatient, the admin's provider, simple dosing, Oral, "Thrice daily", in Tablet. */
export async function drugOrder(p: Patient, encounterUuid: string, s: OrderSpec): Promise<MadeOrder> {
  const drug = s.drug ? await drugNamed(s.drug) : null;
  const made = await post<Uuid & { orderNumber: string }>('order', {
    type: 'drugorder',
    orderType: await byDisplay('ordertype?v=default', 'Drug Order'),
    patient: p.uuid,
    encounter: encounterUuid,
    careSetting: await byDisplay('caresetting?v=default', 'Outpatient'),
    orderer: await adminProvider(),
    ...(drug ? { drug: drug.uuid } : { concept: s.concept }),
    dosingType: 'org.openmrs.SimpleDosingInstructions',
    dose: s.dose,
    doseUnits: CIEL.tablet,
    route: CIEL.oral,
    frequency: await thriceDaily(),
    duration: s.duration,
    durationUnits: CIEL.days,
    quantity: s.quantity,
    quantityUnits: CIEL.tablet,
    numRefills: s.refills,
    ...(s.activatedAt ? { dateActivated: new Date(s.activatedAt).toISOString() } : {}),
    action: 'NEW',
  });
  return { uuid: made.uuid, orderNumber: made.orderNumber, drug };
}

export interface RxA {
  encounter: { uuid: string; at: number };
  A1: MadeOrder;
  A2: MadeOrder;
  A3: MadeOrder;
}
export const A_ORDERS: Record<'A1' | 'A2' | 'A3', OrderSpec> = {
  A1: { drug: 'Amoxicillin 500mg', dose: 1, duration: 7, quantity: 21, refills: 0 },
  A2: { drug: 'Acetaminophen 325 mg', dose: 2, duration: 5, quantity: 30, refills: 1 },
  A3: { drug: 'Advil 400mg', dose: 1, duration: 5, quantity: 15, refills: 0 },
};
/** Prescription A: an "Order" encounter 10 minutes before now, in the patient's visit, with A1, A2, A3 made in that order. */
export async function prescriptionA(p: Patient & { visitUuid: string | null }, only?: ('A1' | 'A2' | 'A3')[]): Promise<RxA> {
  const encounter = await orderEncounter(p, 10, p.visitUuid);
  const made: Partial<Record<'A1' | 'A2' | 'A3', MadeOrder>> = {};
  for (const k of ['A1', 'A2', 'A3'] as const) if (!only || only.includes(k)) made[k] = await drugOrder(p, encounter.uuid, A_ORDERS[k]);
  const none: MadeOrder = { uuid: '', orderNumber: '', drug: null };
  return { encounter, A1: made.A1 ?? none, A2: made.A2 ?? none, A3: made.A3 ?? none };
}

/** An order stopped by the prescriber through REST (as T22): a DISCONTINUE order of it. */
export async function discontinue(p: Patient, encounterUuid: string, o: MadeOrder): Promise<void> {
  if (!o.drug) throw new Error('only an order with a drug');
  await post('order', {
    type: 'drugorder',
    action: 'DISCONTINUE',
    previousOrder: o.uuid,
    patient: p.uuid,
    encounter: encounterUuid,
    careSetting: await byDisplay('caresetting?v=default', 'Outpatient'),
    orderer: await adminProvider(),
    drug: o.drug.uuid,
    concept: o.drug.concept,
    orderReasonNonCoded: 'Made-up reason for a check',
  });
}

/** A drug allergy through REST (as T44): Penicillins, severe, rash. */
export async function penicillinAllergy(p: Patient): Promise<void> {
  await post(`patient/${p.uuid}/allergy`, {
    allergen: { allergenType: 'DRUG', codedAllergen: { uuid: CIEL.penicillins } },
    severity: { uuid: CIEL.severe },
    reactions: [{ reaction: { uuid: CIEL.rash } }],
  });
}

// ---- Dispensing events through FHIR, as the module's saveEvent and setFulfillerStatus send them ----

export interface EventSpec {
  kind: 'dispensed' | 'paused' | 'declined';
  /** A dispense's quantity, in the order's units (not hundredths). */
  quantity?: number;
  /** The quantity's unit code; Tablet unless told. */
  unitCode?: string;
  /** The drug; the order's unless told. */
  drugUuid?: string;
  reasonUuid?: string;
  /** When it was handed over; now unless told. */
  at?: number;
}
/** Posts a dispensing event of an order through FHIR, by the admin's provider at the login location; gives its id. */
export async function postEvent(p: Patient, o: MadeOrder, e: EventSpec): Promise<string> {
  const when = fhirTime(e.at ?? Date.now());
  const status = { dispensed: 'completed', paused: 'on-hold', declined: 'declined' }[e.kind];
  const drugUuid = e.drugUuid ?? o.drug?.uuid;
  const body: Record<string, unknown> = {
    resourceType: 'MedicationDispense',
    status,
    authorizingPrescription: [{ reference: `MedicationRequest/${o.uuid}` }],
    subject: { reference: `Patient/${p.uuid}` },
    performer: [{ actor: { reference: `Practitioner/${await adminProvider()}` } }],
    location: { reference: `Location/${await loginLocationUuid()}` },
    whenHandedOver: when,
    whenPrepared: when,
    ...(drugUuid ? { medicationReference: { reference: `Medication/${drugUuid}` } } : {}),
  };
  if (e.kind === 'dispensed') body['quantity'] = { value: e.quantity ?? 0, code: e.unitCode ?? CIEL.tablet };
  else body['statusReasonCodeableConcept'] = { coding: [{ code: e.reasonUuid }] };
  const made = await fhirPost<{ id: string }>('MedicationDispense', body);
  return made.id;
}
/** Sets an order's fulfiller status through FHIR (a merge patch of its extension), as setFulfillerStatus does. */
export async function setFulfiller(orderUuid: string, code: 'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null): Promise<void> {
  await call('PATCH', `fhir2/R4/MedicationRequest/${orderUuid}`, { extension: [{ url: FULFILLER_EXT, valueCode: code }] }, 'application/merge-patch+json');
}
/** A pause as the module saves it: the event, then the fulfiller status ON_HOLD. */
export async function pauseThroughFhir(p: Patient, o: MadeOrder, at?: number): Promise<void> {
  await postEvent(p, o, { kind: 'paused', reasonUuid: await memberNamed(settings().pauseReasonSetUuid, REASON_CLARIFY), ...(at ? { at } : {}) });
  await setFulfiller(o.uuid, 'ON_HOLD');
}
/** A decline as the module saves it: the event, then the fulfiller status DECLINED. */
export async function declineThroughFhir(p: Patient, o: MadeOrder, at?: number): Promise<void> {
  await postEvent(p, o, { kind: 'declined', reasonUuid: await memberNamed(settings().declineReasonSetUuid, REASON_UNAVAILABLE), ...(at ? { at } : {}) });
  await setFulfiller(o.uuid, 'DECLINED');
}

export interface SavedDispense {
  id: string;
  status: string;
  quantity?: { value?: number; code?: string; unit?: string };
  medicationReference?: { reference?: string; display?: string };
  performer?: { actor?: { reference?: string; display?: string } }[];
  location?: { reference?: string; display?: string };
  substitution?: { wasSubstituted?: boolean; type?: { coding?: { code?: string }[] }; reason?: { coding?: { code?: string }[] }[] };
  statusReasonCodeableConcept?: { coding?: { code?: string }[] };
}
/** The dispensing events of an order as the backend has them. */
export const eventsOf = (orderUuid: string): Promise<SavedDispense[]> => fhirSearch<SavedDispense>(`MedicationDispense?prescription=${orderUuid}&_count=100`);
/** An order as the backend reads it through FHIR: its status and its fulfiller status (null when none). */
export async function requestOf(orderUuid: string): Promise<{ status: string; fulfiller: string | null }> {
  const r = await fhirGet<{ status: string; extension?: { url: string; valueCode?: string | null }[] }>(`MedicationRequest/${orderUuid}`);
  return { status: r.status, fulfiller: r.extension?.find((e) => e.url === FULFILLER_EXT)?.valueCode ?? null };
}
/** The moment an order's `validityPeriod.start` gives, through FHIR. */
export async function prescribedMoment(orderUuid: string): Promise<number> {
  const r = await fhirGet<{ dispenseRequest?: { validityPeriod?: { start?: string } } }>(`MedicationRequest/${orderUuid}`);
  const s = r.dispenseRequest?.validityPeriod?.start;
  if (!s) throw new Error(`the order ${orderUuid} has no validityPeriod.start`);
  return moment(s);
}
/** The codes of a FHIR codeable concept (or several). */
export const codes = (c: { coding?: { code?: string }[] } | undefined): string[] => (c?.coding ?? []).map((x) => x.code ?? '');

// ---- The session, as the browser has it ----

export interface Session {
  personName: string;
  providerUuid: string;
  locationUuid: string;
  locationName: string;
}
/** The logged-in user's name, provider, and the login location, read back from the session in the browser. */
export async function browserSession(page: Page): Promise<Session> {
  const url = new URL('../ws/rest/v1/session?v=custom:(user:(person:(display)),currentProvider:(uuid),sessionLocation:(uuid,display))', siteUrl).href;
  const s = (await (await page.request.get(url)).json()) as {
    user?: { person?: { display?: string } };
    currentProvider?: { uuid?: string } | null;
    sessionLocation?: { uuid?: string; display?: string } | null;
  };
  if (!s.user?.person?.display || !s.currentProvider?.uuid || !s.sessionLocation?.uuid) throw new Error(`the session lacks a user, provider or location: ${JSON.stringify(s)}`);
  return { personName: s.user.person.display, providerUuid: s.currentProvider.uuid, locationUuid: s.sessionLocation.uuid, locationName: s.sessionLocation.display ?? '' };
}

// ---- Opening the pages ----

/** Logs in through O3's login screens, at the login location. */
export async function logIn(page: Page): Promise<void> {
  await page.goto(`${siteUrl}login`);
  await page.getByLabel('Username', { exact: true }).fill(adminUser);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/location$/);
  await page.getByText(loginLocation, { exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
}

export const pageUrl = (): string => `${siteUrl}${pagePath}`;
export const chartUrl = (p: Patient): string => `${siteUrl}patient/${p.uuid}/chart/${chartPath}`;

/** Opens the Dispensing page fresh (logged in already, unless told to log in). */
export async function openDispensing(page: Page, o: { logIn?: boolean; state?: 'ready' | 'error' } = {}): Promise<void> {
  if (o.logIn !== false) await logIn(page);
  await page.goto(pageUrl());
  await settled(page, 'pharmacy', o.state);
}
/** Opens the patient's chart page "Dispensing" fresh. */
export async function openChart(page: Page, p: Patient, o: { logIn?: boolean; state?: 'ready' | 'error' } = {}): Promise<void> {
  if (o.logIn !== false) await logIn(page);
  await page.goto(chartUrl(p));
  await settled(page, 'chart', o.state);
}
/** The page is drawn and has read the backend. */
export async function settled(page: Page, which: 'pharmacy' | 'chart', state: 'ready' | 'error' = 'ready'): Promise<void> {
  await expect(pd(page)).toBeVisible({ timeout: 60_000 });
  await expect(pd(page)).toHaveAttribute('data-page', which);
  await expect(pd(page)).toHaveAttribute('data-state', state, { timeout: 60_000 });
}

/** "Dispensing" in O3's app menu, opened if it is closed: a link or menu item of that word whose address is not a chart's. */
export async function appMenuLink(page: Page): Promise<Locator> {
  // Not a chart's entry, and not O3's own dispensing app, whose link has the same name.
  const notChart = page.locator(':not([href*="/chart/"]):not([href$="/spa/dispensing"])');
  const link = page.getByRole('link', { name: 'Dispensing', exact: true }).or(page.getByRole('menuitem', { name: 'Dispensing', exact: true })).and(notChart);
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  return link.first();
}
/** The chart's left menu, and its entry "Dispensing". */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Dispensing', exact: true });

// ---- Failures made in the browser (nothing else is intercepted) ----

type Match = (url: URL) => boolean;
const fhirPath = (url: URL, resource: string): boolean => new RegExp(`/ws/fhir2/R4/${resource}/?$`).test(url.pathname);
/** Makes the browser's requests of a method matching a test fail with HTTP 500; gives a count and a way to let them through again. */
async function fail(page: Page, method: string, match: Match): Promise<{ count: () => number; release: () => Promise<void> }> {
  let n = 0;
  const handler = async (route: Route): Promise<void> => {
    if (route.request().method() !== method) return route.fallback();
    n += 1;
    await route.fulfill({
      status: 500,
      contentType: 'application/fhir+json',
      json: { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'exception', diagnostics: 'Made-up failure, by a check.' }] },
    });
  };
  await page.route(match, handler);
  return { count: () => n, release: () => page.unroute(match, handler) };
}
/** `GET …/Encounter?_query=encountersWithMedicationRequests…` (the list of prescriptions). */
export const failPrescriptionList = (page: Page) =>
  fail(page, 'GET', (u) => fhirPath(u, 'Encounter') && u.searchParams.get('_query') === 'encountersWithMedicationRequests');
/** `GET …/MedicationRequest?patient=…` (the chart's orders). */
export const failPatientOrders = (page: Page) => fail(page, 'GET', (u) => fhirPath(u, 'MedicationRequest') && u.searchParams.has('patient'));
/** `GET …/AllergyIntolerance…`. */
export const failAllergies = (page: Page) => fail(page, 'GET', (u) => fhirPath(u, 'AllergyIntolerance'));
/** `POST …/MedicationDispense` (saveEvent). */
export const failSaveEvent = (page: Page) => fail(page, 'POST', (u) => fhirPath(u, 'MedicationDispense'));
/** `PATCH …/MedicationRequest/<uuid>` (setFulfillerStatus). */
export const failSetFulfiller = (page: Page) => fail(page, 'PATCH', (u) => /\/ws\/fhir2\/R4\/MedicationRequest\/[^/]+\/?$/.test(u.pathname));

// ---- The Dispensing page ----

export const pd = (page: Page): Locator => page.locator('[data-pd]');
export type Tab = 'toDispense' | 'paused' | 'all';
export const TABS: Tab[] = ['toDispense', 'paused', 'all'];
export const TAB_WORDS: Record<Tab, string> = { toDispense: 'To dispense', paused: 'Paused', all: 'All' };
export const EMPTY_WORDS: Record<Tab, (since: string) => string> = {
  toDispense: () => 'No prescription to dispense.',
  paused: () => 'No paused prescription.',
  all: (since) => `No prescription since ${since}.`,
};
export const RX_STATUS_WORDS = { toDispense: 'To dispense', paused: 'Paused', done: 'Done' };

export const since = (page: Page): Locator => pd(page).locator('[data-pd-since]');
export const searchBox = (page: Page): Locator => pd(page).locator('input[data-pd-search]');
export const tab = (page: Page, k: Tab): Locator => pd(page).locator(`[data-pd-tab="${k}"]`);
export const anyTab = (page: Page): Locator => pd(page).locator('[data-pd-tab]');
export const listTable = (page: Page): Locator => pd(page).locator('table[data-pd-list="prescriptions"]');
export const emptyLine = (page: Page, k: Tab | 'orders' | 'events'): Locator => pd(page).locator(`[data-pd-empty="${k}"]`);
export const errorLine = (page: Page): Locator => pd(page).locator('[data-pd-error]');
/** "Try again" of the page (not of a panel). */
export const retry = (page: Page): Locator => pd(page).locator('[data-pd-retry]:not([data-pd-panel] [data-pd-retry])');
export const rxRows = (page: Page): Locator => listTable(page).locator('tr[data-pd-prescription]');
/** A prescription's row in the list shown. */
export const rxRow = (page: Page, encounterUuid: string): Locator => listTable(page).locator(`tr[data-pd-prescription][data-encounter-uuid="${encounterUuid}"]`);

/** Types into the search box and leaves it. */
export async function search(page: Page, text: string): Promise<void> {
  await searchBox(page).fill(text);
  await searchBox(page).dispatchEvent('input');
  await expect(searchBox(page)).toHaveValue(text);
}
/** Shows a tab: it is selected and its table (or its empty line) is there. */
export async function showTab(page: Page, k: Tab): Promise<void> {
  if ((await tab(page, k).getAttribute('aria-selected')) !== 'true') await tab(page, k).click();
  await expect(tab(page, k)).toHaveAttribute('aria-selected', 'true');
  await expect(listTable(page).or(emptyLine(page, k)).first()).toBeVisible();
}
/** Opens the Dispensing page, searches the patient's family name and shows a tab (All unless told). */
export async function findPatient(page: Page, p: Patient, o: { logIn?: boolean; tab?: Tab } = {}): Promise<void> {
  await openDispensing(page, { logIn: o.logIn });
  await search(page, p.family);
  await showTab(page, o.tab ?? 'all');
}

// ---- The side panel ----

export type PanelKind = 'prescription' | 'dispense' | 'pause' | 'decline';
export const panel = (page: Page, k?: PanelKind): Locator => pd(page).locator(k ? `[data-pd-panel="${k}"]` : '[data-pd-panel]');
export const card = (scope: Locator, orderUuid: string): Locator => scope.locator(`[data-pd-order][data-uuid="${orderUuid}"]`);
export const cards = (scope: Locator): Locator => scope.locator('[data-pd-order]');
export const eventsIn = (scope: Locator): Locator => scope.locator('[data-pd-event]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-pd-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-pd-field-error="${name}"]`);
export const anyFieldError = (scope: Locator): Locator => scope.locator('[data-pd-field-error]');
export const saveButton = (scope: Locator): Locator => scope.locator('[data-pd-save]');
export const cancelButton = (scope: Locator): Locator => scope.locator('[data-pd-cancel]');
export const closeButton = (scope: Locator): Locator => scope.locator('[data-pd-close]');
export const saveError = (scope: Locator): Locator => scope.locator('[data-pd-save-error]');
export const allergies = (scope: Locator): Locator => scope.locator('[data-pd-allergies]');
export const actionButton = (scope: Locator, k: 'dispense' | 'pause' | 'decline'): Locator => scope.locator(`[data-pd-${k}]`);

/** Opens a prescription in the side panel from its row's Open, and gives the panel (its allergies read). */
export async function openPrescription(page: Page, encounterUuid: string): Promise<Locator> {
  await rxRow(page, encounterUuid).locator('[data-pd-open]').click();
  const p = panel(page, 'prescription');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-encounter-uuid', encounterUuid);
  await expect(allergies(p)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
  return p;
}
/** From an open prescription, an order's "Dispense", "Pause" or "Decline"; gives that panel, its choices read. */
export async function openAction(page: Page, encounterUuid: string, orderUuid: string, k: 'dispense' | 'pause' | 'decline'): Promise<Locator> {
  await actionButton(card(panel(page, 'prescription'), orderUuid), k).click();
  const p = panel(page, k);
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-order-uuid', orderUuid);
  await expect(p).toHaveAttribute('data-encounter-uuid', encounterUuid);
  await expect(saveButton(p)).toBeVisible({ timeout: 30_000 });
  await expect(field(p, k === 'dispense' ? 'quantity' : 'reason').first()).toBeVisible({ timeout: 30_000 });
  return p;
}
/** Saves a dispense, pause or decline panel: Save is on; the prescription is shown again, read back. */
export async function saveAndShowPrescription(page: Page, p: Locator, encounterUuid: string): Promise<Locator> {
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  const rx = panel(page, 'prescription');
  await expect(rx).toBeVisible({ timeout: 30_000 });
  await expect(rx).toHaveAttribute('data-encounter-uuid', encounterUuid);
  await expect(pd(page)).toHaveAttribute('data-state', 'ready');
  return rx;
}
/** Dispenses a quantity of an order as ordered, through the screen; gives the prescription read back. */
export async function dispenseOnScreen(page: Page, encounterUuid: string, orderUuid: string, quantity: string): Promise<Locator> {
  const p = await openAction(page, encounterUuid, orderUuid, 'dispense');
  await typeInto(field(p, 'quantity'), quantity);
  await expectAccepted(p);
  return saveAndShowPrescription(page, p, encounterUuid);
}
/** Pauses or declines an order with a reason (by its name), through the screen; gives the prescription read back. */
export async function reasonOnScreen(page: Page, encounterUuid: string, orderUuid: string, k: 'pause' | 'decline', reasonName: string): Promise<Locator> {
  const p = await openAction(page, encounterUuid, orderUuid, k);
  const set = k === 'pause' ? settings().pauseReasonSetUuid : settings().declineReasonSetUuid;
  await choose(field(p, 'reason'), await memberNamed(set, reasonName));
  await expectAccepted(p);
  return saveAndShowPrescription(page, p, encounterUuid);
}

export const STATUS_WORDS: Record<string, string> = {
  awaiting: 'Awaiting',
  partlyDispensed: 'Partly dispensed',
  paused: 'Paused',
  dispensed: 'Dispensed',
  declined: 'Declined',
  stopped: 'Stopped by prescriber',
  expired: 'Expired',
};
/** Each attribute of an element, as the spec names it (`data-` is added). */
export async function expectAttrs(l: Locator, attrs: Record<string, string>, what = ''): Promise<void> {
  await expect(l, what).toHaveCount(1);
  for (const [k, v] of Object.entries(attrs)) await expect(l, `${what} data-${k}`).toHaveAttribute(`data-${k}`, v);
}
/** An order's card (or chart row): its status and the tag's words, its figures in hundredths. */
export async function expectOrder(
  c: Locator,
  want: { status: string; dispensed: number; left: number; authorised?: number; backendStatus?: string; fulfiller?: string },
  what = 'order',
): Promise<void> {
  const attrs: Record<string, string> = { status: want.status, dispensed: String(want.dispensed), left: String(want.left) };
  if (want.authorised !== undefined) attrs['authorised'] = String(want.authorised);
  if (want.backendStatus !== undefined) attrs['backend-status'] = want.backendStatus;
  if (want.fulfiller !== undefined) attrs['fulfiller-status'] = want.fulfiller;
  await expectAttrs(c, attrs, what);
  await expect(c, `${what} tag`).toContainText(STATUS_WORDS[want.status]!);
}
/** The buttons of an order's card, by A1. */
export async function expectActions(c: Locator, dispense: boolean, pause: boolean, decline: boolean, what = 'order'): Promise<void> {
  await expect(actionButton(c, 'dispense'), `${what}: "Dispense" ${dispense ? '' : 'not '}offered`).toHaveCount(dispense ? 1 : 0);
  await expect(actionButton(c, 'pause'), `${what}: "Pause" ${pause ? '' : 'not '}offered`).toHaveCount(pause ? 1 : 0);
  await expect(actionButton(c, 'decline'), `${what}: "Decline" ${decline ? '' : 'not '}offered`).toHaveCount(decline ? 1 : 0);
  if (dispense) await expect(actionButton(c, 'dispense')).toContainText('Dispense');
  if (pause) await expect(actionButton(c, 'pause')).toContainText('Pause');
  if (decline) await expect(actionButton(c, 'decline')).toContainText('Decline');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}
/** Types into a text field, replacing what is there, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
  await input.dispatchEvent('change');
  await input.press('Tab');
}
/** What a field's input holds. */
export const valueOf = async (f: Locator): Promise<string> => (await inputOf(f)).inputValue();
/** Chooses an option of a list (a `select`) by its value; `''` the empty first one. */
export async function choose(f: Locator, value: string): Promise<void> {
  await (await inputOf(f)).selectOption({ value });
  await expect(await inputOf(f)).toHaveValue(value);
}
/** Every option value of a list, the empty one included, in the page's order. */
export const optionValues = async (f: Locator): Promise<string[]> =>
  (await inputOf(f)).locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));

/** A field refused for a reason, shown; Save off. */
export async function expectRefused(p: Locator, name: string, reason: string): Promise<void> {
  const e = p.locator(`[data-pd-field-error="${name}"][data-reason="${reason}"]`);
  await expect(e, `${name} refused as ${reason}`).toHaveCount(1);
  await expect(e).toBeVisible();
  await expect(saveButton(p), 'Save is off').toBeDisabled();
}
/** A field not refused. */
export async function expectNotRefused(p: Locator, name: string): Promise<void> {
  await expect(fieldError(p, name), `${name} not refused`).toHaveCount(0);
}
/** No refusal at any field, Save on. */
export async function expectAccepted(p: Locator): Promise<void> {
  await expect(anyFieldError(p), 'no refusal').toHaveCount(0);
  await expect(saveButton(p), 'Save is on').toBeEnabled();
}

// ---- Words ----

/** A text as a pattern that allows any spacing between its words, and either apostrophe or double quote. */
export function loosely(text: string, flags = ''): RegExp {
  return new RegExp(
    text
      .split(/\s+/)
      .map((w) =>
        w
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/'/g, "['’]")
          .replace(/"/g, '["“”]'),
      )
      .join('\\s*'),
    flags,
  );
}
/** A text with patterns of its own (a date's), spacing as `loosely`. */
export function looselyWith(parts: (string | { pattern: string })[]): RegExp {
  return new RegExp(parts.map((x) => (typeof x === 'string' ? loosely(x).source : x.pattern)).join('\\s*'));
}
/** The whole text of an element, spacing as `loosely`. */
export const exactly = (text: string): RegExp => new RegExp(`^\\s*${loosely(text).source}\\s*$`);
